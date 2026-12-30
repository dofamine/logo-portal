import {
  calendarCetOffsetMs,
  calendarDayMs,
  calendarDefaultDurationMs,
  calendarDefaultStartHour,
  calendarTimeZone,
} from './calendar.constants';
import type { ICalendarTiming } from './calendar.model';

export function getCalendarDay(value: string | Date): string {
  return getCalendarWallTime(value).toISOString().slice(0, 10);
}

export function getCalendarPickerDate(
  value: string,
  lastAllDayDate = false,
): Date {
  const date = lastAllDayDate ? getCalendarLastDay(value) : value;
  const local = getCalendarWallTime(date);
  return new Date(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
    12,
  );
}

export function getCalendarPickerTime(value: string): Date {
  const local = getCalendarWallTime(value);
  return createCalendarPickerTime(local.getUTCHours(), local.getUTCMinutes());
}

export function createCalendarPickerTime(hour: number, minute = 0): Date {
  // A separate reference date keeps the time picker independent of browser DST
  // on the selected appointment date.
  return new Date(2000, 0, 15, hour, minute);
}

export function getCalendarLastDay(exclusiveEnd: string): Date {
  return new Date(new Date(exclusiveEnd).getTime() - calendarDayMs);
}

export function getCalendarInstant(
  date: Date,
  time?: Date | null,
  exclusiveDay = false,
): Date {
  const instant = new Date(0);
  instant.setUTCFullYear(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + Number(exclusiveDay),
  );
  instant.setUTCHours(time?.getHours() ?? 0, time?.getMinutes() ?? 0, 0, 0);
  return new Date(instant.getTime() - calendarCetOffsetMs);
}

export function getCalendarDefaultTiming(date: Date): ICalendarTiming {
  const now = new Date();
  const wallDay = getCalendarWallTime(date);
  wallDay.setUTCHours(calendarDefaultStartHour, 0, 0, 0);
  const duration = calendarDefaultDurationMs;
  const start =
    getCalendarDay(date) === getCalendarDay(now)
      ? (Math.floor(now.getTime() / duration) + 1) * duration
      : wallDay.getTime() - calendarCetOffsetMs;

  return getCalendarSelectionTiming(new Date(start), false);
}

export function getCalendarSelectionTiming(
  start: Date,
  allDay: boolean,
  selectedEnd?: Date,
): ICalendarTiming {
  const duration = allDay ? calendarDayMs : calendarDefaultDurationMs;
  const end = selectedEnd ?? new Date(start.getTime() + duration);
  return {
    start: start.toISOString(),
    end: end.toISOString(),
    allDay,
  };
}

export function getCalendarTimeRangeLabel(
  { start, end, allDay }: ICalendarTiming,
  locale: string,
): string {
  const crossesDays = getCalendarDay(start) !== getCalendarDay(end);
  const date = { day: 'numeric', month: 'short' } as const;
  const time = {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  } as const;
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone: calendarTimeZone,
    ...(allDay || crossesDays ? date : {}),
    ...(!allDay ? time : {}),
  });
  return formatter.formatRange(
    new Date(start),
    allDay ? getCalendarLastDay(end) : new Date(end),
  );
}

function getCalendarWallTime(value: string | Date): Date {
  return new Date(new Date(value).getTime() + calendarCetOffsetMs);
}
