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
  calendarUserFields,
  getCalendarUser,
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

const acceptanceSelect = {
  acceptedAt: true,
  user: { select: calendarUserFields },
  event: { select: invitationSelect.event.select },
} satisfies Prisma.CalendarEventGuestSelect;

export interface ICalendarAlert {
  id: string;
  type: 'invitation' | 'reminder' | 'acceptance' | 'update';
  guestName?: string;
  title: string;
  start: Date | null;
  allDay: boolean;
}

@Injectable()
export class CalendarAlertService {
  constructor(private readonly prismaService: PrismaService) {}

  async getAlerts(userId: string): Promise<ICalendarAlert[]> {
    const now = Date.now();
    const [invitations, reminders, acceptances, updates] = await Promise.all([
      this.getInvitations(userId, now),
      this.getReminders(userId, now),
      this.getAcceptances(userId, now),
      this.getUpdates(userId, now),
    ]);
    return [...invitations, ...reminders, ...acceptances, ...updates];
  }

  private async getInvitations(
    userId: string,
    now: number,
  ): Promise<ICalendarAlert[]> {
    const rows = await this.prismaService.calendarEventGuest.findMany({
      where: {
        userId,
        status: ECalendarResponse.pending,
        followsSeries: false,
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
    return rows.flatMap(({ invitedAt, event }) => {
      if (!invitedAt) return [];

      return [
        {
          id: `invitation:${event.id}:${invitedAt.toISOString()}`,
          type: 'invitation',
          title: event.title,
          start: event.repeat === ECalendarRepeat.none ? event.startAt : null,
          allDay: event.allDay,
        },
      ];
    });
  }

  private async getUpdates(
    userId: string,
    now: number,
  ): Promise<ICalendarAlert[]> {
    const guests = await this.prismaService.calendarEventGuest.findMany({
      where: {
        userId,
        status: { not: ECalendarResponse.declined },
        eventUpdatedAt: { gte: new Date(now - CALENDAR_DAY_MS) },
        event: { cancelled: false },
      },
      orderBy: [{ eventUpdatedAt: 'desc' }, { eventId: 'asc' }],
      select: { eventUpdatedAt: true, event: invitationSelect.event },
    });

    return guests.flatMap(({ eventUpdatedAt, event }) =>
      eventUpdatedAt
        ? [
            {
              id: `update:${event.id}:${eventUpdatedAt.toISOString()}`,
              type: 'update',
              title: event.title,
              start:
                event.repeat === ECalendarRepeat.none ? event.startAt : null,
              allDay: event.allDay,
            },
          ]
        : [],
    );
  }

  private async getAcceptances(
    userId: string,
    now: number,
  ): Promise<ICalendarAlert[]> {
    const guests = await this.prismaService.calendarEventGuest.findMany({
      where: {
        status: ECalendarResponse.confirmed,
        acceptedAt: { gte: new Date(now - CALENDAR_DAY_MS) },
        event: { organizerId: userId, cancelled: false },
      },
      orderBy: [{ acceptedAt: 'desc' }, { eventId: 'asc' }, { userId: 'asc' }],
      select: acceptanceSelect,
    });

    return guests.flatMap(({ acceptedAt, event, user }) => {
      if (!acceptedAt) return [];
      const guest = getCalendarUser(user);
      return [
        {
          id: `acceptance:${event.id}:${user.id}:${acceptedAt.toISOString()}`,
          type: 'acceptance',
          title: event.title,
          guestName: [guest.name, guest.surname].filter(Boolean).join(' '),
          start: event.repeat === ECalendarRepeat.none ? event.startAt : null,
          allDay: event.allDay,
        },
      ];
    });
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
