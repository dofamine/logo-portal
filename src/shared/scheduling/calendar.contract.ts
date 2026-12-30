export const ECalendarEventType = {
  meeting: 'meeting',
  therapy: 'therapy',
} as const;
export type ECalendarEventType =
  (typeof ECalendarEventType)[keyof typeof ECalendarEventType];

export const ECalendarPlace = {
  room1: 'room1',
  room2: 'room2',
  room3: 'room3',
  room4: 'room4',
  room5: 'room5',
  online: 'online',
  outOfStudio: 'outOfStudio',
} as const;
export type ECalendarPlace =
  (typeof ECalendarPlace)[keyof typeof ECalendarPlace];

export const ECalendarReminderOffset = {
  weekBefore: 'weekBefore',
  dayBefore: 'dayBefore',
  hourBefore: 'hourBefore',
  fifteenMinutesBefore: 'fifteenMinutesBefore',
} as const;
export type ECalendarReminderOffset =
  (typeof ECalendarReminderOffset)[keyof typeof ECalendarReminderOffset];

export const ECalendarRepeat = {
  none: 'none',
  daily: 'daily',
  weekly: 'weekly',
} as const;
export type TCalendarRepeat =
  (typeof ECalendarRepeat)[keyof typeof ECalendarRepeat];
export type TCalendarResponse = 'pending' | 'confirmed' | 'declined';
export type TCalendarScope = 'occurrence' | 'series';
export type TCalendarTreatment =
  'logo' | 'tnpm' | 'psycotherapia' | 'tuttoraggio';

export interface ICalendarPerson {
  id: string;
  name: string;
  surname: string;
}

export interface ICalendarOptions {
  patients: ICalendarPerson[];
  guests: ICalendarPerson[];
}

export interface ICalendarRange<TDate = string> {
  start: TDate;
  end: TDate;
}

export interface ICalendarTiming<TDate = string> extends ICalendarRange<TDate> {
  allDay: boolean;
}

interface ICalendarEventFields<TDate = string> extends ICalendarTiming<TDate> {
  title: string;
  description: string;
  isPrivate: boolean;
  repeat: TCalendarRepeat;
  eventType: ECalendarEventType;
  treatment: TCalendarTreatment | null;
  place: ECalendarPlace | null;
  reminderOffsets: ECalendarReminderOffset[];
}

export interface ICalendarOccurrence<
  TDate = string,
> extends ICalendarEventFields<TDate> {
  id: string;
  seriesId: string | null;
  index: number;
  organizer: ICalendarPerson;
  patients: ICalendarPerson[];
  guests: { person: ICalendarPerson; status: TCalendarResponse }[];
  editable: boolean;
  isOrganizer: boolean;
  response: TCalendarResponse | null;
}

export interface ICalendarBusyBlock<
  TDate = string,
> extends ICalendarTiming<TDate> {
  busy: true;
}

export type TCalendarItem<TDate = string> =
  ICalendarOccurrence<TDate> | ICalendarBusyBlock<TDate>;
export type TWorkloadItem<TDate = string> = TCalendarItem<TDate> & {
  place: ECalendarPlace;
};

export interface ICalendarEventForm extends ICalendarEventFields {
  patientIds: string[];
  guestIds: string[];
}

type TOptionalEventFields = 'isPrivate' | 'place' | 'reminderOffsets';
export type TCalendarEventRequest = Omit<
  ICalendarEventForm,
  TOptionalEventFields
> &
  Partial<Pick<ICalendarEventForm, TOptionalEventFields>>;
