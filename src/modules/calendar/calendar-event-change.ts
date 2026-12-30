import { BadRequestException } from '@nestjs/common';
import {
  ECalendarEventType,
  type TCalendarEventRequest,
} from '../../shared/scheduling/calendar.contract.js';
import { getCalendarDayStart } from '../../shared/scheduling/calendar-policy.js';
import { getCalendarTiming, getEventTiming } from './calendar-event.js';

export type TEventTiming = ReturnType<typeof getCalendarTiming>;
export type TEventFields = Pick<
  Required<TCalendarEventRequest>,
  | 'title'
  | 'description'
  | 'isPrivate'
  | 'repeat'
  | 'eventType'
  | 'treatment'
  | 'place'
  | 'reminderOffsets'
> &
  TEventTiming;

interface IOccurrenceChange {
  operation: 'update' | 'replace' | 'create';
  reissueInvitations: boolean;
}

export function getOccurrenceChange(
  source: TEventFields,
  index: number,
  isException: boolean,
  next: TEventFields,
): IOccurrenceChange {
  const previous = getEventTiming(source, isException ? 0 : index);
  const reissueInvitations = hasTimingChanged(previous, next);
  if (!isException) return { operation: 'create', reissueInvitations };
  return {
    operation: reissueInvitations ? 'replace' : 'update',
    reissueInvitations,
  };
}

export function getOccurrenceFields({
  title,
  description,
  isPrivate,
  startAt,
  endAt,
  allDay,
  eventType,
  treatment,
  place,
  reminderOffsets,
}: TEventFields): Omit<TEventFields, 'repeat'> {
  return {
    title,
    description,
    isPrivate,
    startAt,
    endAt,
    allDay,
    eventType,
    treatment,
    place,
    reminderOffsets,
  };
}

export function hasTimingChanged(
  previous: TEventTiming,
  next: TEventTiming,
): boolean {
  return (
    previous.startAt.getTime() !== next.startAt.getTime() ||
    previous.endAt.getTime() !== next.endAt.getTime() ||
    previous.allDay !== next.allDay
  );
}

export function getSeriesTiming(
  root: TEventTiming,
  previous: TEventTiming,
  timing: TEventTiming,
): TEventTiming {
  const shifted =
    root.startAt.getTime() +
    (timing.startAt.getTime() - previous.startAt.getTime());
  const startAt = timing.allDay
    ? getCalendarDayStart(shifted)
    : new Date(shifted);
  const endAt = new Date(
    startAt.getTime() + timing.endAt.getTime() - timing.startAt.getTime(),
  );
  return { startAt, endAt, allDay: timing.allDay };
}

export function getEventFields(
  payload: TCalendarEventRequest,
  existing?: Pick<TEventFields, 'reminderOffsets' | 'isPrivate' | 'place'>,
): TEventFields {
  const { eventType = ECalendarEventType.meeting, treatment = null } = payload;
  const isTherapy = eventType === ECalendarEventType.therapy;
  if (isTherapy !== (treatment !== null)) {
    throw new BadRequestException('Select one treatment for a therapy event');
  }
  if (!isTherapy && payload.place != null) {
    throw new BadRequestException('A place can only be set for therapy events');
  }
  const selectedPlace =
    payload.place === undefined ? (existing?.place ?? null) : payload.place;

  return {
    ...getCalendarTiming(payload),
    title: payload.title.trim(),
    description: payload.description.trim(),
    isPrivate: payload.isPrivate ?? existing?.isPrivate ?? false,
    eventType,
    treatment,
    place: isTherapy ? selectedPlace : null,
    reminderOffsets: payload.reminderOffsets ?? existing?.reminderOffsets ?? [],
    repeat: payload.repeat,
  };
}
