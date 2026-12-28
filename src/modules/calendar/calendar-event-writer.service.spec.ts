import type { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  ECalendarReminderOffset,
  ECalendarRepeat,
  ECalendarResponse,
} from '../../generated/prisma/enums.js';
import { CalendarEventWriterService } from './calendar-event-writer.service.js';
import { CalendarEventDto } from './dto/calendar-event.dto.js';

describe('calendar reminder settings on edits', () => {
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
      guestIds: ['original-guest'],
      ...overrides,
    });
  }

  it('keeps reminder settings and existing invitation metadata when creating an exception', async () => {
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
});
