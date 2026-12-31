import { workloadRooms } from '@scheduling/projected-workload.contract';
import type { IWorkloadBooking, TWorkloadGridItem } from './workload.model';

interface IWorkloadColumn<T extends TWorkloadGridItem> {
  place: (typeof workloadPlaceOptions)[number];
  allDay: T[];
  timed: IWorkloadBooking<T>[];
  lanes: number;
}

const hourMs = 3_600_000;
const startHour = 7;
const endHour = 22;
export const workloadPlaceOptions = workloadRooms.map((value) => ({
  value,
  label: 'calendar.place.' + value,
}));

export function getWorkloadHours(
  firstHour: number,
  lastHour: number,
): string[] {
  return Array.from(
    { length: lastHour - firstHour + 1 },
    (_, index) => String(firstHour + index).padStart(2, '0') + ':00',
  );
}

export function getWorkloadWindow(
  dayStart: Date,
  items: readonly TWorkloadGridItem[] = [],
): { start: number; end: number; firstHour: number; lastHour: number } {
  const day = dayStart.getTime();
  let firstHour = startHour;
  let lastHour = endHour;
  for (const item of items) {
    if (!('slot' in item)) continue;
    firstHour = Math.min(
      firstHour,
      Math.floor((Date.parse(item.start) - day) / hourMs),
    );
    lastHour = Math.max(
      lastHour,
      Math.ceil((Date.parse(item.end) - day) / hourMs),
    );
  }
  return {
    start: day + firstHour * hourMs,
    end: day + lastHour * hourMs,
    firstHour,
    lastHour,
  };
}

export function getWorkloadTimePosition(
  time: number,
  start: number,
  end: number,
): number {
  return (100 * (time - start)) / (end - start);
}

export function getWorkloadColumns<T extends TWorkloadGridItem>(
  items: readonly T[],
  { start, end }: { start: number; end: number },
): IWorkloadColumn<T>[] {
  return workloadPlaceOptions.map((place) => {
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

function getWorkloadBookings<T extends TWorkloadGridItem>(
  items: T[],
  windowStart: number,
  windowEnd: number,
): IWorkloadBooking<T>[] {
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

  let group: IWorkloadBooking<T>[] = [];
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

function setWorkloadLaneCount<T extends TWorkloadGridItem>(
  group: IWorkloadBooking<T>[],
  lanes: number,
): void {
  for (const booking of group) booking.lanes = lanes;
}
