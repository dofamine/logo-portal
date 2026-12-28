import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import {
  ECalendarReminderOffset,
  ECalendarRepeat,
  ECalendarResponse,
} from '../../../generated/prisma/enums.js';
import { CALENDAR_DAY_MS } from '../calendar.constants.js';
import {
  getEventTiming,
  getOccurrenceIndexes,
  getPersonalEventAccess,
} from '../calendar-event.js';

const minuteMs = 60_000;
const hourMs = 60 * minuteMs;
const reminderWindowMs = 2 * minuteMs;
const allDayStartMs = 9 * hourMs;
const reminderLeadMs = {
  [ECalendarReminderOffset.weekBefore]: 7 * CALENDAR_DAY_MS,
  [ECalendarReminderOffset.dayBefore]: CALENDAR_DAY_MS,
  [ECalendarReminderOffset.hourBefore]: hourMs,
  [ECalendarReminderOffset.fifteenMinutesBefore]: 15 * minuteMs,
};
const reminderSelect = {
  id: true,
  seriesId: true,
  occurrenceIndex: true,
  title: true,
  startAt: true,
  endAt: true,
  allDay: true,
  repeat: true,
  reminderOffsets: true,
  exceptions: { select: { occurrenceIndex: true } },
} satisfies Prisma.CalendarEventSelect;
type TReminderEvent = Prisma.CalendarEventGetPayload<{
  select: typeof reminderSelect;
}>;

const invitationSelect = {
  invitedAt: true,
  event: {
    select: {
      id: true,
      seriesId: true,
      title: true,
      startAt: true,
      allDay: true,
      repeat: true,
    },
  },
} satisfies Prisma.CalendarEventGuestSelect;
type TInvitationRow = Prisma.CalendarEventGuestGetPayload<{
  select: typeof invitationSelect;
}>;

export interface ICalendarAlert {
  id: string;
  type: 'invitation' | 'reminder';
  title: string;
  start: Date | null;
  allDay: boolean;
}

@Injectable()
export class CalendarAlertService {
  constructor(private readonly prismaService: PrismaService) {}

  async getAlerts(userId: string): Promise<ICalendarAlert[]> {
    const now = Date.now();
    const [invitations, reminders] = await Promise.all([
      this.getInvitations(userId, now),
      this.getReminders(userId, now),
    ]);
    return [...invitations, ...reminders];
  }

  private async getInvitations(
    userId: string,
    now: number,
  ): Promise<ICalendarAlert[]> {
    const rows = await this.prismaService.calendarEventGuest.findMany({
      where: {
        userId,
        status: ECalendarResponse.pending,
        invitedAt: { gte: new Date(now - CALENDAR_DAY_MS) },
        event: {
          cancelled: false,
          OR: [
            { repeat: { not: ECalendarRepeat.none } },
            { endAt: { gt: new Date(now) } },
          ],
        },
      },
      orderBy: [{ invitedAt: 'desc' }, { eventId: 'asc' }],
      select: invitationSelect,
    });

    return this.getInvitationAlerts(rows);
  }

  private getInvitationAlerts(rows: TInvitationRow[]): ICalendarAlert[] {
    const alerts = new Map<string, ICalendarAlert>();
    for (const { invitedAt, event } of rows) {
      if (!invitedAt) continue;

      const id = `invitation:${event.seriesId ?? event.id}:${invitedAt.toISOString()}`;
      // Exceptions inherit the invitation timestamp. Prefer the series details.
      if (event.seriesId && alerts.has(id)) continue;
      alerts.set(id, {
        id,
        type: 'invitation',
        title: event.title,
        start: event.repeat === ECalendarRepeat.none ? event.startAt : null,
        allDay: event.allDay,
      });
    }

    return [...alerts.values()];
  }

  private async getReminders(
    userId: string,
    now: number,
  ): Promise<ICalendarAlert[]> {
    const events = await this.prismaService.calendarEvent.findMany({
      where: {
        cancelled: false,
        reminderOffsets: { isEmpty: false },
        startAt: { lte: new Date(now + reminderLeadMs.weekBefore) },
        AND: [
          getPersonalEventAccess(userId),
          {
            OR: [
              { repeat: { not: ECalendarRepeat.none } },
              { startAt: { gt: new Date(now - allDayStartMs) } },
            ],
          },
        ],
      },
      select: reminderSelect,
    });

    return events.flatMap((event) => this.getOccurrenceReminders(event, now));
  }

  private getOccurrenceReminders(
    event: TReminderEvent,
    now: number,
  ): ICalendarAlert[] {
    const exceptions = new Set(
      event.exceptions.map(({ occurrenceIndex }) => occurrenceIndex),
    );
    const allDayOffset = event.allDay ? allDayStartMs : 0;
    const earliest = now - reminderWindowMs;
    // Search by occurrence starts rather than event durations.
    const schedule = { ...event, endAt: new Date(event.startAt.getTime() + 1) };

    return event.reminderOffsets.flatMap((offset) => {
      const lead = reminderLeadMs[offset];
      const range = {
        startAt: new Date(earliest + lead - allDayOffset),
        endAt: new Date(now + lead - allDayOffset + 1),
      };
      return getOccurrenceIndexes(schedule, range, exceptions).flatMap(
        (index) => {
          const { startAt, endAt } = getEventTiming(event, index);
          const due = startAt.getTime() + allDayOffset - lead;
          if (due < earliest || due > now || endAt.getTime() <= now) return [];
          return [
            {
              id: `reminder:${event.seriesId ?? event.id}:${event.occurrenceIndex ?? index}:${startAt.toISOString()}:${offset}`,
              type: 'reminder',
              title: event.title,
              start: startAt,
              allDay: event.allDay,
            },
          ];
        },
      );
    });
  }
}
