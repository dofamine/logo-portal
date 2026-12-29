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

describe('calendar settings on edits', () => {
  const organizerId = 'organizer-1';
  const invitedAt = new Date('2027-01-03T08:30:00Z');
  const reminderOffsets = [ECalendarReminderOffset.dayBefore];
  const series = {
    id: 'series-1',
    organizerId,
    startAt: new Date('2027-01-05T08:00:00Z'),
    endAt: new Date('2027-01-05T09:00:00Z'),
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
    calendarEvent: {
      findUniqueOrThrow: vi.fn().mockResolvedValue(series),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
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
      title: 'Updated appointment',
      start: '2027-01-06T09:00:00Z',
      end: '2027-01-06T10:00:00Z',
      repeat: series.repeat,
      eventType: series.eventType,
      treatment: series.treatment,
      guestIds: ['original-guest'],
      ...overrides,
    });
  }

  it('keeps place, privacy, reminders, and existing invitations when creating an exception', async () => {
    await calendarEventWriterService.updateEvent(
      series.id,
      { scope: 'occurrence', index: 1 },
      createEdit({ guestIds: ['original-guest', 'new-guest'] }),
      organizerId,
    );

    expect(transaction.calendarEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        seriesId: series.id,
        occurrenceIndex: 1,
        isPrivate: true,
        place: ECalendarPlace.room2,
        reminderOffsets,
        guests: { create: [...series.guests, { userId: 'new-guest' }] },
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
});
