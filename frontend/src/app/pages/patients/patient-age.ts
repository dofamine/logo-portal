import { parseCalendarDate } from '../../shared/utils/parse-calendar-date';

export function getPatientAgeInMonths(
  birthday: string | null | undefined,
  today = new Date(),
): number | null {
  const birthDate = parseCalendarDate(birthday);
  if (!birthDate || birthDate > today) return null;

  const months =
    (today.getUTCFullYear() - birthDate.getUTCFullYear()) * 12 +
    today.getUTCMonth() -
    birthDate.getUTCMonth();
  const endOfMonth = new Date(today);
  endOfMonth.setUTCMonth(today.getUTCMonth() + 1, 0);
  const anniversaryDay = Math.min(
    birthDate.getUTCDate(),
    endOfMonth.getUTCDate(),
  );

  return today.getUTCDate() < anniversaryDay ? months - 1 : months;
}
