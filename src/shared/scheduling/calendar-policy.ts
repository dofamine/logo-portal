export const CALENDAR_CET_OFFSET_MS = 60 * 60 * 1000;
export const CALENDAR_DAY_MS = 24 * CALENDAR_CET_OFFSET_MS;
export const CALENDAR_TITLE_MAX_LENGTH = 200;
export const CALENDAR_DESCRIPTION_MAX_LENGTH = 20_000;

export function getCalendarDayStart(timestamp: number): Date {
  const day = Math.floor(
    (timestamp + CALENDAR_CET_OFFSET_MS) / CALENDAR_DAY_MS,
  );
  return new Date(day * CALENDAR_DAY_MS - CALENDAR_CET_OFFSET_MS);
}
