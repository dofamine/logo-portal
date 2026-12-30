import {
  ECalendarEventType,
  ECalendarPlace,
  ECalendarReminderOffset,
  type ICalendarOccurrence,
  type ICalendarPerson,
  type TCalendarItem,
  type TCalendarRepeat,
  type TCalendarResponse,
} from '@scheduling/calendar.contract';

export type {
  ICalendarBusyBlock,
  ICalendarEventForm,
  ICalendarOccurrence,
  ICalendarOptions,
  ICalendarPerson,
  ICalendarTiming,
  TCalendarItem,
  TCalendarRepeat,
  TCalendarResponse,
  TCalendarScope,
} from '@scheduling/calendar.contract';

export const calendarGuestStatusDisplay = {
  confirmed: { icon: 'pi-check', label: 'calendar.guestAccepted' },
  declined: { icon: 'pi-times-circle', label: 'calendar.declined' },
  pending: { icon: 'pi-clock', label: 'calendar.pending' },
} satisfies Record<TCalendarResponse, { icon: string; label: string }>;

export interface ICalendarGuestStatus {
  icon: string;
  label: string;
  count: number;
  showCount: boolean;
}

export function getCalendarGuestStatuses(
  event: ICalendarOccurrence,
): ICalendarGuestStatus[] {
  if (!event.isOrganizer) return [];

  const counts = { confirmed: 0, declined: 0, pending: 0 };
  for (const { status } of event.guests) counts[status]++;
  return (Object.keys(counts) as TCalendarResponse[]).flatMap((status) =>
    counts[status]
      ? [
          {
            ...calendarGuestStatusDisplay[status],
            count: counts[status],
            showCount: event.guests.length > 1,
          },
        ]
      : [],
  );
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

export function getCalendarItemKey(
  item: TCalendarItem,
  position: number,
): string {
  return 'busy' in item
    ? `busy:${item.start}:${item.end}:${position}`
    : `${item.id}:${item.index}`;
}

export function getMatchingCalendarEvent<T extends TCalendarItem>(
  items: readonly T[],
  selected: T,
): T | null {
  return (
    items.find((item) => {
      if ('busy' in selected) {
        return (
          'busy' in item &&
          item.start === selected.start &&
          item.end === selected.end &&
          (!('place' in selected) ||
            ('place' in item && item.place === selected.place))
        );
      }

      return (
        !('busy' in item) &&
        item.id === selected.id &&
        item.index === selected.index
      );
    }) ?? null
  );
}
