export {
  CALENDAR_CET_OFFSET_MS as calendarCetOffsetMs,
  CALENDAR_DAY_MS as calendarDayMs,
  CALENDAR_DESCRIPTION_MAX_LENGTH as calendarDescriptionMaxLength,
  CALENDAR_TITLE_MAX_LENGTH as calendarTitleMaxLength,
} from '@scheduling/calendar-policy';

// Fixed UTC+01:00. IANA Etc/GMT identifiers use the reversed sign.
export const calendarTimeZone = 'Etc/GMT-1';
export const calendarDatePipeTimeZone = '+0100';

export const calendarWeekStartsOn = 1;
export const calendarRefreshIntervalMs = 60_000;

export const calendarDefaultDurationMinutes = 30;
export const calendarDefaultDurationMs =
  calendarDefaultDurationMinutes * 60 * 1000;
export const calendarDefaultStartHour = 9;
export const calendarAllDayEndHour = 10;
export const calendarTimePickerStepMinutes = 5;
