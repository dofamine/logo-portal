export const DATE_LIMITS = {
  birthday: 120,
  diagnosisDate: 50,
} as const;

export function isDateWithinPastYears(
  date: Date,
  maxYears: number,
  now = new Date(),
): boolean {
  const today = new Date(now);
  today.setUTCHours(0, 0, 0, 0);

  const earliest = new Date(today);
  const month = earliest.getUTCMonth();
  earliest.setUTCFullYear(earliest.getUTCFullYear() - maxYears);

  // Clamp February 29 to February 28 when the earliest year is not a leap year.
  if (earliest.getUTCMonth() !== month) earliest.setUTCDate(0);

  const day = new Date(date);
  day.setUTCHours(0, 0, 0, 0);

  return day >= earliest && day <= today;
}
