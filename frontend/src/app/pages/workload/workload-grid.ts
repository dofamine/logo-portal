import { calendarPlaceOptions } from '../calendar/calendar.model';
import type { IWorkloadBooking, TWorkloadItem } from './workload.model';

interface IWorkloadColumn {
  place: (typeof calendarPlaceOptions)[number];
  allDay: TWorkloadItem[];
  timed: IWorkloadBooking[];
  lanes: number;
}

const hourMs = 3_600_000;
const startHour = 7;
const endHour = 22;
export const workloadHours = Array.from(
  { length: endHour - startHour + 1 },
  (_, index) => String(startHour + index).padStart(2, '0') + ':00',
);

export function getWorkloadWindow(dayStart: Date): {
  start: number;
  end: number;
} {
  return {
    start: dayStart.getTime() + startHour * hourMs,
    end: dayStart.getTime() + endHour * hourMs,
  };
}

export function getWorkloadTimePosition(
  time: number,
  start: number,
  end: number,
): number {
  return (100 * (time - start)) / (end - start);
}

export function getWorkloadColumns(
  items: TWorkloadItem[],
  dayStart: Date,
): IWorkloadColumn[] {
  const { start, end } = getWorkloadWindow(dayStart);
  return calendarPlaceOptions.map((place) => {
    const events = items.filter((item) => item.place === place.value);
    const allDay = events.filter((item) => item.allDay);
    const timed = getWorkloadBookings(events, start, end);
    const lanes = timed.reduce(
      (max, booking) => Math.max(max, booking.lanes),
      1,
    );
    return { place, allDay, timed, lanes };
  });
}

function getWorkloadBookings(
  items: TWorkloadItem[],
  windowStart: number,
  windowEnd: number,
): IWorkloadBooking[] {
  const bookings = items
    .filter((item) => !item.allDay)
    .map((item) => ({
      item,
      start: Math.max(Date.parse(item.start), windowStart),
      end: Math.min(Date.parse(item.end), windowEnd),
      lane: 0,
      lanes: 1,
    }))
    .filter(({ start, end }) => start < end)
    .sort(
      (first, second) => first.start - second.start || second.end - first.end,
    );

  let group: IWorkloadBooking[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;

  for (const booking of bookings) {
    if (booking.start >= groupEnd) {
      setWorkloadLaneCount(group, laneEnds.length);
      group = [];
      laneEnds = [];
    }
    const availableLane = laneEnds.findIndex((end) => end <= booking.start);
    booking.lane = availableLane < 0 ? laneEnds.length : availableLane;
    laneEnds[booking.lane] = booking.end;
    group.push(booking);
    groupEnd = Math.max(groupEnd, booking.end);
  }

  setWorkloadLaneCount(group, laneEnds.length);
  return bookings;
}

function setWorkloadLaneCount(group: IWorkloadBooking[], lanes: number): void {
  for (const booking of group) booking.lanes = lanes;
}

export function getWorkloadEventKey(
  item: TWorkloadItem,
  position: number,
): string {
  return 'busy' in item
    ? `busy:${item.start}:${item.end}:${position}`
    : `${item.id}:${item.index}`;
}
