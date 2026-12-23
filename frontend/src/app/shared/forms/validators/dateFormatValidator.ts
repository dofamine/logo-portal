import { ValidatorFn } from '@angular/forms';
import { parseCalendarDate } from '../../utils/parse-calendar-date';
// @ts-ignore
import { isDateWithinPastYears } from '@shared-validation/calendar-date-range';

export const dateFormatValidator: ValidatorFn = (control) => {
  const value: unknown = control.value;
  if (value == null || value === '') return null;

  return parseCalendarDate(value) ? null : { date: true };
};

export function dateRangeValidator(maxYears: number): ValidatorFn {
  return (control) => {
    const date = parseCalendarDate(control.value);
    if (!date) return null;

    return isDateWithinPastYears(date, maxYears)
      ? null
      : { dateRange: { maxYears } };
  };
}
