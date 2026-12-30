import {
  CALENDAR_DAY_MS,
  getCalendarDayStart,
} from '@scheduling/calendar-policy';
import type { TCalendarItem } from '@scheduling/calendar.contract';

const agendaDayCount = 6;

export interface IAgendaDay {
  start: number;
  events: TCalendarItem[];
}

export function getAgendaRange(now: number): { start: Date; end: Date } {
  const start = getCalendarDayStart(now);
  return {
    start,
    end: new Date(start.getTime() + agendaDayCount * CALENDAR_DAY_MS),
  };
}

export function getAgendaDays(
  start: Date,
  events: TCalendarItem[],
): IAgendaDay[] {
  const ordered = events
    .map((item) => ({
      item,
      start: Date.parse(item.start),
      end: Date.parse(item.end),
    }))
    .sort(
      (left, right) =>
        Number(right.item.allDay) - Number(left.item.allDay) ||
        left.start - right.start,
    );

  return Array.from({ length: agendaDayCount }, (_, index) => {
    const dayStart = start.getTime() + index * CALENDAR_DAY_MS;
    const dayEnd = dayStart + CALENDAR_DAY_MS;
    return {
      start: dayStart,
      events: ordered
        .filter((event) => event.start < dayEnd && event.end > dayStart)
        .map(({ item }) => item),
    };
  });
}
