// Fixed UTC+01:00. IANA Etc/GMT identifiers use the reversed sign.
export const calendarTimeZone = 'Etc/GMT-1';
export const calendarDatePipeTimeZone = '+0100';
export const calendarCetOffsetMs = 60 * 60 * 1000;
export const calendarDayMs = 24 * calendarCetOffsetMs;
export const calendarWeekStartsOn = 1;
export const calendarRefreshIntervalMs = 60_000;

export const calendarDefaultDurationMinutes = 30;
export const calendarDefaultDurationMs =
  calendarDefaultDurationMinutes * 60 * 1000;
export const calendarDefaultStartHour = 9;
export const calendarAllDayEndHour = 10;
export const calendarTimePickerStepMinutes = 5;

export const calendarTitleMaxLength = 200;
export const calendarDescriptionMaxLength = 20_000;
