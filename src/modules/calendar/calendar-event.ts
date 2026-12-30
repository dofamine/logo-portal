import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { CalendarEvent, Prisma } from '../../generated/prisma/client.js';
import {
  ECalendarRepeat,
  ECalendarResponse,
  EPatientStatus,
} from '../../generated/prisma/enums.js';
import {
  CALENDAR_CET_OFFSET_MS,
  CALENDAR_DAY_MS,
  CALENDAR_MAX_YEAR,
} from './calendar.constants.js';
import type {
  CalendarRangeDto,
  CalendarTimingDto,
} from './dto/calendar-event.dto.js';

export const selectablePatientStatuses = [
  EPatientStatus.active,
  EPatientStatus.pending,
];

export const calendarPersonFields = {
  id: true,
  name: true,
  surname: true,
} as const;
export const calendarUserFields = {
  ...calendarPersonFields,
  email: true,
} as const;

export const calendarPeople = {
  organizer: { select: calendarUserFields },
  patients: { select: { patient: { select: calendarPersonFields } } },
  guests: { select: { status: true, user: { select: calendarUserFields } } },
} as const satisfies Prisma.CalendarEventInclude;

export type TCalendarEventWithPeople = Prisma.CalendarEventGetPayload<{
  include: typeof calendarPeople;
}>;
export type TCalendarPerson = Prisma.UserGetPayload<{
  select: typeof calendarPersonFields;
}>;
type TEventTiming = Pick<CalendarEvent, 'startAt' | 'endAt' | 'allDay'>;
type TEventSchedule = TEventTiming & Pick<CalendarEvent, 'repeat'>;
export type TCalendarRange = Pick<TEventTiming, 'startAt' | 'endAt'>;

export function getCalendarUser({
  id,
  name,
  surname,
  email,
}: TCalendarPerson & { email: string }): TCalendarPerson {
  return {
    id,
    name: name.trim() || (!surname.trim() ? email : ''),
    surname: surname.trim(),
  };
}

export function getCalendarEventFilter(
  range: TCalendarRange,
  userId: string,
  patientId?: string,
): Prisma.CalendarEventWhereInput {
  const personalAccess = getPersonalEventAccess(userId);
  return {
    ...getCalendarScheduleFilter(range),
    AND: patientId
      ? getPatientEventAccess(patientId, personalAccess)
      : personalAccess,
  };
}

export function getCalendarScheduleFilter(
  range: TCalendarRange,
): Prisma.CalendarEventWhereInput {
  return {
    cancelled: false,
    startAt: { lt: range.endAt },
    OR: [
      { endAt: { gt: range.startAt } },
      { repeat: { not: ECalendarRepeat.none } },
    ],
  };
}

export function getPersonalEventAccess(
  userId: string,
): Prisma.CalendarEventWhereInput {
  return {
    OR: [
      { organizerId: userId },
      {
        guests: {
          some: { userId, status: { not: ECalendarResponse.declined } },
        },
      },
    ],
  };
}

function getPatientEventAccess(
  patientId: string,
  personalAccess: Prisma.CalendarEventWhereInput,
): Prisma.CalendarEventWhereInput {
  return {
    OR: [
      {
        patients: {
          some: {
            patientId,
            patient: { status: { in: selectablePatientStatuses } },
          },
        },
      },
      { ...personalAccess, patients: { some: { patientId } } },
    ],
  };
}

export function getCalendarRange(range: CalendarRangeDto): TCalendarRange {
  const startAt = new Date(range.start);
  const endAt = new Date(range.end);
  if (!(startAt < endAt))
    throw new BadRequestException('End must be after start');
  return { startAt, endAt };
}

export function getCalendarTiming(payload: CalendarTimingDto): TEventTiming {
  const { startAt, endAt } = getCalendarRange(payload);
  if (
    payload.allDay &&
    [startAt, endAt].some(
      (date) =>
        date.getTime() !== getCalendarDayStart(date.getTime()).getTime(),
    )
  ) {
    throw new BadRequestException('All-day events must use CET day boundaries');
  }
  return { startAt, endAt, allDay: payload.allDay };
}

export function getEventTiming(
  event: TEventSchedule,
  index: number,
): TEventTiming {
  const interval = getRepeatInterval(event.repeat);
  if (index !== 0 && !interval)
    throw new NotFoundException('Occurrence not found');
  const offset = interval * index;
  const startAt = new Date(event.startAt.getTime() + offset);
  const endAt = new Date(event.endAt.getTime() + offset);
  if (endAt.getUTCFullYear() > CALENDAR_MAX_YEAR)
    throw new NotFoundException('Occurrence not found');
  return { startAt, endAt, allDay: event.allDay };
}

export function getOccurrenceIndexes(
  event: TEventSchedule,
  range: TCalendarRange,
  exceptions: Set<number | null>,
): number[] {
  const interval = getRepeatInterval(event.repeat);
  if (!interval) return [0];

  // Include only occurrences whose end exceeds the start of the requested range.
  const first = Math.max(
    0,
    Math.floor((range.startAt.getTime() - event.endAt.getTime()) / interval) +
      1,
  );
  const last = Math.ceil(
    (range.endAt.getTime() - event.startAt.getTime()) / interval,
  );
  const indexes: number[] = [];
  for (let index = first; index < last; index++) {
    if (!exceptions.has(index)) indexes.push(index);
  }
  return indexes;
}

export function getCalendarDayStart(timestamp: number): Date {
  const day = Math.floor(
    (timestamp + CALENDAR_CET_OFFSET_MS) / CALENDAR_DAY_MS,
  );
  return new Date(day * CALENDAR_DAY_MS - CALENDAR_CET_OFFSET_MS);
}

function getRepeatInterval(repeat: ECalendarRepeat): number {
  if (repeat === ECalendarRepeat.daily) return CALENDAR_DAY_MS;
  if (repeat === ECalendarRepeat.weekly) return 7 * CALENDAR_DAY_MS;
  return 0;
}
