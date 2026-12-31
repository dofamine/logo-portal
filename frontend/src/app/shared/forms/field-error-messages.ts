export const FIELD_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  required: 'ui.thisFieldIsRequired',
  email: 'ui.enterAValidEmailAddress',
  date: 'ui.enterAValidDateInDdMmYyyy',
  dateRange: 'ui.enterADateBetweenTodayAndYearsYears',
  minlength: 'ui.useAtLeastLimitCharacters',
  maxlength: 'ui.useNoMoreThanLimitCharacters',
  pattern: 'ui.enterAValidValue',
  passwordMismatch: 'ui.passwordsDoNotMatch',
  invalidRange: 'calendar.invalidRange',
  duplicateTreatment: 'ui.duplicateTreatmentGroup',
};

export const DEFAULT_FIELD_ERROR_MESSAGE = 'ui.enterAValidValue';
