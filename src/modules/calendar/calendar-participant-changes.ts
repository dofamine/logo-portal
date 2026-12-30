import type { Prisma } from '../../generated/prisma/client.js';
import { ECalendarResponse } from '../../generated/prisma/enums.js';
import type { TCalendarEventRequest } from '../../shared/scheduling/calendar.contract.js';
import type { TEventFields } from './calendar-event-change.js';

export const eventParticipantFields = {
  guests: { select: { userId: true, status: true, invitedAt: true } },
  patients: { select: { patientId: true } },
} as const satisfies Prisma.CalendarEventInclude;

export type TEventWithParticipants = Prisma.CalendarEventGetPayload<{
  include: typeof eventParticipantFields;
}>;

interface IParticipantDelta {
  added: string[];
  removed: string[];
}

export interface IEventParticipantChanges {
  guests: IParticipantDelta;
  patients: IParticipantDelta;
}

export type TParticipantSelection = Pick<
  TCalendarEventRequest,
  'guestIds' | 'patientIds'
>;

export function getParticipants(
  event: TEventWithParticipants,
): TParticipantSelection {
  return {
    guestIds: event.guests.map(({ userId }) => userId),
    patientIds: event.patients.map(({ patientId }) => patientId),
  };
}

export function getParticipantCreateData(
  { guestIds, patientIds }: TParticipantSelection,
  seriesGuests?: ReadonlySet<string>,
): Pick<Prisma.CalendarEventUncheckedCreateInput, 'guests' | 'patients'> {
  return {
    guests: {
      create: guestIds.map((userId) => ({
        userId,
        ...(seriesGuests?.has(userId) && { followsSeries: true }),
      })),
    },
    patients: { create: patientIds.map((patientId) => ({ patientId })) },
  };
}

export function getInheritedParticipantCreateData(
  source: TEventWithParticipants,
  selection: TParticipantSelection,
  eventUpdatedAt?: Date,
): Pick<Prisma.CalendarEventUncheckedCreateInput, 'guests' | 'patients'> {
  const invitedGuests = new Map(
    source.guests.map((guest) => [guest.userId, guest]),
  );
  return {
    ...getParticipantCreateData(selection),
    guests: {
      create: selection.guestIds.map((userId) => {
        const guest = invitedGuests.get(userId);
        return guest
          ? {
              ...guest,
              followsSeries: true,
              ...(guest.status !== ECalendarResponse.declined &&
                eventUpdatedAt && { eventUpdatedAt }),
            }
          : { userId };
      }),
    },
  };
}

export function getParticipantChanges(
  payload: TParticipantSelection,
  event: TEventWithParticipants,
): IEventParticipantChanges {
  return {
    guests: getParticipantDelta(
      event.guests.map(({ userId }) => userId),
      payload.guestIds,
    ),
    patients: getParticipantDelta(
      event.patients.map(({ patientId }) => patientId),
      payload.patientIds,
    ),
  };
}

export function hasGuestVisibleChanges(
  event: TEventWithParticipants,
  fields: TEventFields,
  changes: IEventParticipantChanges,
): boolean {
  if (!event.guests.length) return false;

  const detailFields = [
    'title',
    'description',
    'isPrivate',
    'repeat',
    'eventType',
    'treatment',
    'place',
  ] as const;
  const detailsChanged = detailFields.some(
    (field) => fields[field] !== event[field],
  );
  const remindersChanged =
    fields.reminderOffsets.length !== event.reminderOffsets.length ||
    fields.reminderOffsets.some(
      (offset) => !event.reminderOffsets.includes(offset),
    );
  const participantsChanged = Object.values(changes).some(
    ({ added, removed }) => added.length > 0 || removed.length > 0,
  );
  return detailsChanged || remindersChanged || participantsChanged;
}

function getGuestUpdateData(
  { added, removed }: IParticipantDelta,
  eventUpdatedAt?: Date,
): Prisma.CalendarEventUpdateInput['guests'] {
  if (!added.length && !removed.length && !eventUpdatedAt) return undefined;

  return {
    deleteMany: removed.length ? { userId: { in: removed } } : undefined,
    create: added.map((userId) => ({ userId })),
    updateMany: eventUpdatedAt
      ? {
          where: {
            userId: { notIn: [...added, ...removed] },
            status: { not: ECalendarResponse.declined },
          },
          data: { eventUpdatedAt },
        }
      : undefined,
  };
}

export function getParticipantUpdateData(
  { guests, patients }: IEventParticipantChanges,
  eventUpdatedAt?: Date,
): Prisma.CalendarEventUpdateInput {
  return {
    guests: getGuestUpdateData(guests, eventUpdatedAt),
    patients:
      patients.added.length || patients.removed.length
        ? {
            deleteMany: patients.removed.length
              ? { patientId: { in: patients.removed } }
              : undefined,
            create: patients.added.map((patientId) => ({ patientId })),
          }
        : undefined,
  };
}

function getParticipantDelta(
  current: string[],
  next: string[],
): IParticipantDelta {
  const existing = new Set(current);
  const selected = new Set(next);
  return {
    added: next.filter((id) => !existing.has(id)),
    removed: current.filter((id) => !selected.has(id)),
  };
}
