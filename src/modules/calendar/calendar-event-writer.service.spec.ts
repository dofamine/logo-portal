import type { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  ECalendarEventType,
  ECalendarPlace,
  ECalendarReminderOffset,
  ECalendarRepeat,
  ECalendarResponse,
  ETreatment,
} from '../../generated/prisma/enums.js';
import { CalendarEventWriterService } from './calendar-event-writer.service.js';
import { CalendarEventDto } from './dto/calendar-event.dto.js';

describe('calendar event writes', () => {
  const organizerId = 'organizer-1';
  const invitedAt = new Date('2027-01-03T08:30:00Z');
  const reminderOffsets = [ECalendarReminderOffset.dayBefore];
  const series = {
    id: 'series-1',
    organizerId,
    title: 'Original appointment',
    description: '',
    startAt: new Date('2027-01-05T08:00:00Z'),
    endAt: new Date('2027-01-05T09:00:00Z'),
    allDay: false,
    repeat: ECalendarRepeat.daily,
    reminderOffsets,
    isPrivate: true,
    eventType: ECalendarEventType.therapy,
    treatment: ETreatment.logo,
    place: ECalendarPlace.room2,
    guests: [
      {
        userId: 'original-guest',
        status: ECalendarResponse.confirmed,
        invitedAt,
      },
    ],
    patients: [],
  };
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: series.id }]),
    user: { count: vi.fn().mockResolvedValue(1) },
    patient: { count: vi.fn().mockResolvedValue(1) },
    calendarEvent: {
      findUniqueOrThrow: vi.fn().mockResolvedValue(series),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'replacement' }),
      findMany: vi.fn().mockResolvedValue([]),
      delete: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
  };
  const calendarEventWriterService = new CalendarEventWriterService({
    $transaction: (
      callback: (client: typeof transaction) => Promise<void>,
    ): Promise<void> => callback(transaction),
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function createEdit(
    overrides: Partial<CalendarEventDto> = {},
  ): CalendarEventDto {
    return Object.assign(new CalendarEventDto(), {
      title: series.title,
      start: series.startAt.toISOString(),
      end: series.endAt.toISOString(),
      repeat: series.repeat,
      eventType: series.eventType,
      treatment: series.treatment,
      guestIds: ['original-guest'],
      ...overrides,
    });
  }

  it.each<[Partial<CalendarEventDto>, string]>([
    [{ patientIds: ['patient-1'] }, 'Select a place'],
    [{ place: ECalendarPlace.room2 }, 'Select at least one patient'],
  ])(
    'rejects incomplete therapy events on creation (%s)',
    async (fields, message) => {
      await expect(
        calendarEventWriterService.createEvent(createEdit(fields), organizerId),
      ).rejects.toThrow(message);
      expect(transaction.calendarEvent.create).not.toHaveBeenCalled();
    },
  );

  it('creates a therapy event with a place and patient', async () => {
    const payload = createEdit({
      place: ECalendarPlace.room2,
      patientIds: ['patient-1'],
    });
    await calendarEventWriterService.createEvent(payload, organizerId);
    expect(transaction.calendarEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        place: ECalendarPlace.room2,
        patients: { create: [{ patientId: 'patient-1' }] },
      }),
    });
  });

  it('keeps place, privacy, reminders, and existing invitations when creating an exception', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'occurrence', index: 1 },
      createEdit({
        start: '2027-01-06T08:00:00Z',
        end: '2027-01-06T09:00:00Z',
        guestIds: ['original-guest', 'new-guest'],
      }),
      organizerId,
    );

    expect(transaction.calendarEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        seriesId: series.id,
        occurrenceIndex: 1,
        isPrivate: true,
        place: ECalendarPlace.room2,
        reminderOffsets,
        guests: {
          create: [
            {
              ...series.guests[0],
              followsSeries: true,
              eventUpdatedAt: expect.any(Date),
            },
            { userId: 'new-guest' },
          ],
        },
      }),
    });
  });

  it('allows an explicit empty selection to clear the series reminders', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'series' },
      createEdit({ reminderOffsets: [] }),
      organizerId,
    );

    expect(transaction.calendarEvent.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: series.id },
      data: expect.objectContaining({ reminderOffsets: [] }),
    });
  });

  it('applies a series privacy change to its existing occurrences', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'series' },
      createEdit({ isPrivate: false }),
      organizerId,
    );

    expect(
      transaction.calendarEvent.updateMany,
    ).toHaveBeenCalledExactlyOnceWith({
      where: { seriesId: series.id, cancelled: false },
      data: { isPrivate: false },
    });
    expect(transaction.calendarEvent.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: series.id },
      data: expect.objectContaining({ isPrivate: false }),
    });
  });

  it('clears the place when the organizer removes their selection', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'series' },
      createEdit({ place: null }),
      organizerId,
    );

    expect(transaction.calendarEvent.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: series.id },
      data: expect.objectContaining({ place: null }),
    });
  });

  it('alerts existing guests about detail changes without changing their response', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'series' },
      createEdit({ title: 'Updated appointment' }),
      organizerId,
    );

    expect(transaction.calendarEvent.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: series.id },
      data: expect.objectContaining({
        guests: expect.objectContaining({
          updateMany: {
            where: { userId: { notIn: [] }, status: { not: 'declined' } },
            data: { eventUpdatedAt: expect.any(Date) },
          },
        }),
      }),
    });
    expect(transaction.calendarEvent.delete).not.toHaveBeenCalled();
  });

  it('does not send an update alert after saving the same event details', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'series' },
      createEdit(),
      organizerId,
    );

    expect(transaction.calendarEvent.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: series.id },
      data: expect.objectContaining({ guests: undefined }),
    });
  });

  it('replaces a series and issues fresh pending invitations after a time edit', async () => {
    const start = '2027-01-05T10:00:00Z';
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'series' },
      createEdit({ start, end: '2027-01-05T11:00:00Z' }),
      organizerId,
    );

    expect(transaction.calendarEvent.delete).toHaveBeenCalledExactlyOnceWith({
      where: { id: series.id },
    });
    expect(transaction.calendarEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        startAt: new Date(start),
        place: series.place,
        guests: { create: [{ userId: series.guests[0].userId }] },
      }),
      select: { id: true },
    });
    expect(transaction.calendarEvent.update).not.toHaveBeenCalled();
  });

  it('replaces only the moved occurrence and issues independent invitations', async () => {
    transaction.calendarEvent.findUnique.mockResolvedValueOnce({
      ...series,
      id: 'exception',
      startAt: new Date('2027-01-06T08:00:00Z'),
      endAt: new Date('2027-01-06T09:00:00Z'),
      repeat: ECalendarRepeat.none,
    });
    await calendarEventWriterService.updateTiming(
      series.id,
      { scope: 'occurrence', index: 1 },
      {
        start: '2027-01-06T10:00:00Z',
        end: '2027-01-06T11:00:00Z',
        allDay: false,
      },
      organizerId,
    );

    expect(transaction.calendarEvent.delete).toHaveBeenCalledExactlyOnceWith({
      where: { id: 'exception' },
    });
    expect(transaction.calendarEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        seriesId: series.id,
        occurrenceIndex: 1,
        guests: { create: [{ userId: series.guests[0].userId }] },
      }),
    });
  });
});
