import type { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import {
  ECalendarReminderOffset,
  ECalendarRepeat,
} from '../../../generated/prisma/enums.js';
import { CalendarAlertService } from './calendar-alert.service.js';

const now = new Date('2027-01-05T07:45:30.000Z');
const minute = 60_000;
const day = 24 * 60 * minute;
const userId = 'user-1';

function createReminderEvent(startAt: Date) {
  return {
    id: 'event-1',
    title: 'Calendar entry',
    seriesId: null,
    occurrenceIndex: null,
    startAt,
    endAt: new Date(startAt.getTime() + 60 * minute),
    allDay: false,
    repeat: ECalendarRepeat.none,
    reminderOffsets: [ECalendarReminderOffset.fifteenMinutesBefore],
    exceptions: [],
  };
}

describe('CalendarAlertService', () => {
  const findInvitations = vi.fn();
  const findEvents = vi.fn();
  const calendarAlertService = new CalendarAlertService({
    calendarEventGuest: { findMany: findInvitations },
    calendarEvent: { findMany: findEvents },
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(now.getTime());
    findInvitations.mockReset().mockResolvedValue([]);
    findEvents.mockReset().mockResolvedValue([]);
  });

  afterEach(() => vi.restoreAllMocks());

  it('looks for recent pending invitations and reminders for organizers or guests who have not declined', async () => {
    await calendarAlertService.getAlerts(userId);

    expect(findInvitations).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId,
          status: 'pending',
          followsSeries: false,
          invitedAt: { gte: new Date(now.getTime() - day) },
          event: expect.objectContaining({ cancelled: false }),
        }),
      }),
    );
    expect(findEvents).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          cancelled: false,
          reminderOffsets: { isEmpty: false },
          AND: expect.arrayContaining([
            {
              OR: [
                { organizerId: userId },
                { guests: { some: { userId, status: { not: 'declined' } } } },
              ],
            },
          ]),
        }),
      }),
    );
  });

  it('uses one invitation for a series and excludes occurrences that follow that series', async () => {
    const event = createReminderEvent(new Date('2027-01-06T09:00:00Z'));
    const series = { ...event, repeat: ECalendarRepeat.weekly };
    findInvitations.mockResolvedValue([{ invitedAt: now, event: series }]);

    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
      {
        id: `invitation:${series.id}:${now.toISOString()}`,
        type: 'invitation',
        title: series.title,
        start: null,
        allDay: false,
      },
    ]);
    expect(findInvitations).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ followsSeries: false }),
      }),
    );
  });

  it('retains the specific start when a guest is invited to only one occurrence', async () => {
    const start = new Date('2027-01-06T09:00:00Z');
    const event = {
      ...createReminderEvent(start),
      id: 'exception-1',
      seriesId: 'series-1',
    };
    findInvitations.mockResolvedValue([{ invitedAt: now, event }]);

    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
      expect.objectContaining({ type: 'invitation', start }),
    ]);
  });

  it('returns a recent acceptance addressed to the event organizer', async () => {
    const start = new Date('2027-01-06T09:00:00Z');
    const event = createReminderEvent(start);
    findInvitations.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        acceptedAt: now,
        user: {
          id: 'guest-1',
          name: 'Test',
          surname: 'Guest',
          email: 'guest@example.test',
        },
        event,
      },
    ]);

    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
      {
        id: `acceptance:${event.id}:guest-1:${now.toISOString()}`,
        type: 'acceptance',
        title: event.title,
        guestName: 'Test Guest',
        start,
        allDay: false,
      },
    ]);
    expect(findInvitations).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'confirmed',
          acceptedAt: { gte: new Date(now.getTime() - day) },
          event: { organizerId: userId, cancelled: false },
        },
      }),
    );
  });

  it('delivers an update to a guest who has not declined the event', async () => {
    const event = createReminderEvent(new Date('2027-01-06T09:00:00Z'));
    findInvitations
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ eventUpdatedAt: now, event }]);

    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
      {
        id: `update:${event.id}:${now.toISOString()}`,
        type: 'update',
        title: event.title,
        start: event.startAt,
        allDay: false,
      },
    ]);
    expect(findInvitations).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId,
          status: { not: 'declined' },
          eventUpdatedAt: { gte: new Date(now.getTime() - day) },
          event: { cancelled: false },
        },
      }),
    );
  });

  it.each([
    [ECalendarReminderOffset.weekBefore, 7 * day],
    [ECalendarReminderOffset.dayBefore, day],
    [ECalendarReminderOffset.hourBefore, 60 * minute],
    [ECalendarReminderOffset.fifteenMinutesBefore, 15 * minute],
  ])(
    'delivers the %s offset only during its reminder window',
    async (offset, lead) => {
      const scheduledStart = now.getTime() + lead;
      const milliseconds = [
        scheduledStart,
        scheduledStart + 1,
        scheduledStart - 2 * minute - 1,
      ];
      findEvents.mockResolvedValue(
        milliseconds.map((value, index) => ({
          ...createReminderEvent(new Date(value)),
          id: 'event-' + index,
          reminderOffsets: [offset],
        })),
      );

      await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
        expect.objectContaining({
          type: 'reminder',
          start: new Date(scheduledStart),
        }),
      ]);
    },
  );

  it('uses 09:00 fixed CET as the start of an all-day reminder', async () => {
    const start = new Date('2027-01-04T23:00:00Z');
    findEvents.mockResolvedValue([
      {
        ...createReminderEvent(start),
        allDay: true,
        endAt: new Date(start.getTime() + day),
      },
    ]);

    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
      expect.objectContaining({ type: 'reminder', start, allDay: true }),
    ]);
  });

  it('skips the scheduled time of a recurring occurrence that was overridden', async () => {
    const start = new Date('2027-01-05T08:00:00Z');
    const series = {
      ...createReminderEvent(new Date(start.getTime() - day)),
      repeat: ECalendarRepeat.daily,
    };
    findEvents
      .mockResolvedValueOnce([series])
      .mockResolvedValueOnce([
        { ...series, exceptions: [{ occurrenceIndex: 1 }] },
      ]);

    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([
      expect.objectContaining({ type: 'reminder', start }),
    ]);
    await expect(calendarAlertService.getAlerts(userId)).resolves.toEqual([]);
  });
});
