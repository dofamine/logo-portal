import {
  ECalendarEventType,
  ECalendarPlace,
  ECalendarReminderOffset,
  type ETreatment,
} from '@prisma-shared/enums';

export type TCalendarRepeat = 'none' | 'daily' | 'weekly';
export type TCalendarResponse = 'pending' | 'confirmed' | 'declined';
export type TCalendarScope = 'occurrence' | 'series';

export interface ICalendarPerson {
  id: string;
  name: string;
  surname: string;
}

export interface ICalendarOptions {
  patients: ICalendarPerson[];
  guests: ICalendarPerson[];
}

export interface ICalendarTiming {
  start: string;
  end: string;
  allDay: boolean;
}

interface ICalendarEventFields extends ICalendarTiming {
  title: string;
  description: string;
  isPrivate: boolean;
  repeat: TCalendarRepeat;
  eventType: ECalendarEventType;
  treatment: ETreatment | null;
  place: ECalendarPlace | null;
  reminderOffsets: ECalendarReminderOffset[];
}

export interface ICalendarOccurrence extends ICalendarEventFields {
  id: string;
  seriesId: string | null;
  index: number;
  organizer: ICalendarPerson;
  patients: ICalendarPerson[];
  guests: { person: ICalendarPerson; status: TCalendarResponse }[];
  editable: boolean;
  response: TCalendarResponse | null;
}

export interface ICalendarBusyBlock extends ICalendarTiming {
  busy: true;
}

export type TCalendarItem = ICalendarOccurrence | ICalendarBusyBlock;

export interface ICalendarEventForm extends ICalendarEventFields {
  patientIds: string[];
  guestIds: string[];
}

export const calendarEventTypeOptions = [
  { value: ECalendarEventType.meeting, label: 'calendar.meeting' },
  { value: ECalendarEventType.therapy, label: 'calendar.therapy' },
];

export const calendarPlaceOptions = Object.values(ECalendarPlace).map(
  (value) => ({
    value,
    label: 'calendar.place.' + value,
  }),
);

export const calendarRepeatOptions: {
  value: TCalendarRepeat;
  label: string;
}[] = [
  { value: 'none', label: 'calendar.noRepeat' },
  { value: 'daily', label: 'calendar.daily' },
  { value: 'weekly', label: 'calendar.weekly' },
];

export const calendarReminderOptions = [
  { value: ECalendarReminderOffset.weekBefore, label: 'calendar.weekBefore' },
  { value: ECalendarReminderOffset.dayBefore, label: 'calendar.dayBefore' },
  { value: ECalendarReminderOffset.hourBefore, label: 'calendar.hourBefore' },
  {
    value: ECalendarReminderOffset.fifteenMinutesBefore,
    label: 'calendar.fifteenMinutesBefore',
  },
];

export function getCalendarPersonName({
  name,
  surname,
}: ICalendarPerson): string {
  return [name, surname].filter(Boolean).join(' ');
}
