import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import type { CalendarEvent, Prisma } from '../../generated/prisma/client.js';
import {
  ECalendarEventType,
  ECalendarRepeat,
  ECalendarResponse,
} from '../../generated/prisma/enums.js';
import {
  getCalendarDayStart,
  getCalendarTiming,
  getEventTiming,
  selectablePatientStatuses,
} from './calendar-event.js';
import type {
  CalendarEventDto,
  CalendarScopeDto,
  CalendarTimingDto,
} from './dto/calendar-event.dto.js';

const eventParticipantFields = {
  guests: { select: { userId: true, status: true, invitedAt: true } },
  patients: { select: { patientId: true } },
} as const satisfies Prisma.CalendarEventInclude;

type TEventWithParticipants = Prisma.CalendarEventGetPayload<{
  include: typeof eventParticipantFields;
}>;
type TEventTiming = ReturnType<typeof getCalendarTiming>;
type TEventFields = Pick<
  CalendarEvent,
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

interface IParticipantDelta {
  added: string[];
  removed: string[];
}

interface IEventParticipantChanges {
  guests: IParticipantDelta;
  patients: IParticipantDelta;
}

type TParticipantSelection = Pick<CalendarEventDto, 'guestIds' | 'patientIds'>;

interface IOccurrenceParticipants {
  selection: TParticipantSelection;
  changes: IEventParticipantChanges;
}

interface ICalendarTarget {
  root: TEventWithParticipants;
  source: TEventWithParticipants;
  index: number;
  singleOccurrence: boolean;
}

@Injectable()
export class CalendarEventWriterService {
  constructor(private readonly prismaService: PrismaService) {}

  async createEvent(payload: CalendarEventDto, userId: string): Promise<void> {
    const fields = this.getEventFields(payload);
    await this.prismaService.$transaction(async (prisma) => {
      await this.validateParticipants(
        prisma,
        payload.guestIds,
        payload.patientIds,
        userId,
      );
      await prisma.calendarEvent.create({
        data: {
          ...fields,
          organizerId: userId,
          ...this.createParticipants(payload),
        },
      });
    });
  }

  async updateEvent(
    id: string,
    scope: CalendarScopeDto,
    payload: CalendarEventDto,
    userId: string,
  ): Promise<void> {
    await this.prismaService.$transaction(async (prisma) => {
      const target = await this.getTarget(prisma, id, scope, userId);
      const event = target.singleOccurrence ? target.source : target.root;
      const fields = this.getEventFields(payload, event);
      const changes = this.getParticipantChanges(payload, event);
      await this.validateParticipants(
        prisma,
        changes.guests.added,
        changes.patients.added,
        userId,
      );
      if (target.singleOccurrence) {
        await this.updateOccurrence(prisma, target, fields, {
          selection: payload,
          changes,
        });
        return;
      }

      await this.updateSeries(prisma, event, fields, payload, changes);
    });
  }

  async updateTiming(
    id: string,
    scope: CalendarScopeDto,
    payload: CalendarTimingDto,
    userId: string,
  ): Promise<void> {
    const timing = getCalendarTiming(payload);
    await this.prismaService.$transaction(async (prisma) => {
      const target = await this.getTarget(prisma, id, scope, userId);
      const { root, source, index } = target;
      const previousTiming = getEventTiming(
        source,
        source.id === root.id ? index : 0,
      );
      if (!this.hasTimingChanged(previousTiming, timing)) return;

      if (target.singleOccurrence) {
        await this.updateOccurrence(prisma, target, { ...source, ...timing });
        return;
      }

      await this.replaceSeries(
        prisma,
        root,
        {
          ...this.getOccurrenceFields(root),
          repeat: root.repeat,
          ...this.getSeriesTiming(target, previousTiming, timing),
        },
        this.getParticipants(root),
        undefined,
        source.id === root.id ? undefined : { id: source.id, timing },
      );
    });
  }

  async deleteEvent(
    id: string,
    scope: CalendarScopeDto,
    userId: string,
  ): Promise<void> {
    await this.prismaService.$transaction(async (prisma) => {
      const { root, index, singleOccurrence } = await this.getTarget(
        prisma,
        id,
        scope,
        userId,
      );
      if (!singleOccurrence) {
        await prisma.calendarEvent.delete({ where: { id } });
        return;
      }

      await prisma.calendarEvent.upsert({
        where: {
          seriesId_occurrenceIndex: { seriesId: id, occurrenceIndex: index },
        },
        update: { cancelled: true },
        create: {
          ...getEventTiming(root, index),
          title: root.title,
          organizerId: userId,
          seriesId: id,
          occurrenceIndex: index,
          cancelled: true,
        },
      });
    });
  }

  private async getTarget(
    prisma: Prisma.TransactionClient,
    id: string,
    scope: CalendarScopeDto,
    userId: string,
  ): Promise<ICalendarTarget> {
    // Lock the series row before reading or creating any exception.
    await this.lockSeries(prisma, id, userId);
    const root = await prisma.calendarEvent.findUniqueOrThrow({
      where: { id },
      include: eventParticipantFields,
    });
    const index = scope.index ?? 0;
    const singleOccurrence = scope.scope === 'occurrence';
    if (
      singleOccurrence &&
      (scope.index === undefined || root.repeat === ECalendarRepeat.none)
    ) {
      throw new BadRequestException('Select a recurring occurrence');
    }
    getEventTiming(root, index);
    const occurrenceKey = { seriesId: id, occurrenceIndex: index };
    const exception =
      scope.index === undefined
        ? null
        : await prisma.calendarEvent.findUnique({
            where: { seriesId_occurrenceIndex: occurrenceKey },
            include: eventParticipantFields,
          });
    if (exception?.cancelled)
      throw new NotFoundException('Occurrence not found');
    return { root, source: exception ?? root, index, singleOccurrence };
  }

  private async lockSeries(
    prisma: Prisma.TransactionClient,
    id: string,
    userId: string,
  ): Promise<void> {
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM calendar_events
      WHERE id = ${id} AND organizer_id = ${userId} AND series_id IS NULL
      FOR UPDATE
    `;
    if (!rows.length) throw new NotFoundException('Event not found');
  }

  private async updateSeries(
    prisma: Prisma.TransactionClient,
    event: TEventWithParticipants,
    fields: TEventFields,
    selection: TParticipantSelection,
    changes: IEventParticipantChanges,
  ): Promise<void> {
    if (this.hasTimingChanged(event, fields)) {
      await this.replaceSeries(prisma, event, fields, selection, changes);
      return;
    }

    await this.updateSeriesExceptions(prisma, event, fields, changes);
    const eventUpdatedAt = this.getEventUpdateTime(event, fields, changes);
    await prisma.calendarEvent.update({
      where: { id: event.id },
      data: {
        ...fields,
        ...this.getParticipantUpdate(changes, eventUpdatedAt),
      },
    });
  }

  private async updateOccurrence(
    prisma: Prisma.TransactionClient,
    { root, source, index }: ICalendarTarget,
    event: TEventFields,
    participants?: IOccurrenceParticipants,
  ): Promise<void> {
    const isException = source.id !== root.id;
    const previousTiming = getEventTiming(source, isException ? 0 : index);
    const rescheduled = this.hasTimingChanged(previousTiming, event);

    const eventUpdatedAt = rescheduled
      ? undefined
      : this.getOccurrenceUpdateTime(source, event, participants);
    if (isException && !rescheduled) {
      await prisma.calendarEvent.update({
        where: { id: source.id },
        data: {
          ...this.getOccurrenceFields(event),
          ...(participants &&
            this.getParticipantUpdate(participants.changes, eventUpdatedAt)),
        },
      });
      return;
    }

    if (isException)
      await prisma.calendarEvent.delete({ where: { id: source.id } });
    const selection = participants?.selection ?? this.getParticipants(source);
    await prisma.calendarEvent.create({
      data: {
        ...this.getOccurrenceFields(event),
        organizerId: root.organizerId,
        seriesId: root.id,
        occurrenceIndex: index,
        ...(rescheduled
          ? this.createParticipants(selection)
          : this.getInheritedParticipants(source, selection, eventUpdatedAt)),
      },
    });
  }

  private getOccurrenceUpdateTime(
    source: TEventWithParticipants,
    event: TEventFields,
    participants?: IOccurrenceParticipants,
  ): Date | undefined {
    if (!participants) return undefined;
    return this.getEventUpdateTime(
      source,
      { ...event, repeat: source.repeat },
      participants.changes,
    );
  }

  private getOccurrenceFields({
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

  private getParticipants(
    event: TEventWithParticipants,
  ): TParticipantSelection {
    return {
      guestIds: event.guests.map(({ userId }) => userId),
      patientIds: event.patients.map(({ patientId }) => patientId),
    };
  }

  private createParticipants(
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

  private getInheritedParticipants(
    source: TEventWithParticipants,
    selection: TParticipantSelection,
    eventUpdatedAt?: Date,
  ): Pick<Prisma.CalendarEventUncheckedCreateInput, 'guests' | 'patients'> {
    const invitedGuests = new Map(
      source.guests.map((guest) => [guest.userId, guest]),
    );
    return {
      ...this.createParticipants(selection),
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

  private hasTimingChanged(
    previous: TEventTiming,
    next: TEventTiming,
  ): boolean {
    return (
      previous.startAt.getTime() !== next.startAt.getTime() ||
      previous.endAt.getTime() !== next.endAt.getTime() ||
      previous.allDay !== next.allDay
    );
  }

  private async replaceSeries(
    prisma: Prisma.TransactionClient,
    root: TEventWithParticipants,
    fields: TEventFields,
    selection: TParticipantSelection,
    changes?: IEventParticipantChanges,
    movedException?: { id: string; timing: TEventTiming },
  ): Promise<void> {
    const exceptions = await this.getReplacementExceptions(
      prisma,
      root,
      fields,
      changes,
    );
    await prisma.calendarEvent.delete({ where: { id: root.id } });
    const replacement = await prisma.calendarEvent.create({
      data: {
        ...fields,
        organizerId: root.organizerId,
        ...this.createParticipants(selection),
      },
      select: { id: true },
    });

    const seriesGuests = new Set(selection.guestIds);
    for (const exception of exceptions) {
      const timing =
        movedException?.id === exception.id ? movedException.timing : exception;
      await this.createSeriesException(
        prisma,
        replacement.id,
        exception,
        timing,
        seriesGuests,
      );
    }
  }

  private async createSeriesException(
    prisma: Prisma.TransactionClient,
    seriesId: string,
    exception: TEventWithParticipants,
    { startAt, endAt, allDay }: TEventTiming,
    seriesGuests: ReadonlySet<string>,
  ): Promise<void> {
    await prisma.calendarEvent.create({
      data: {
        ...this.getOccurrenceFields({ ...exception, startAt, endAt, allDay }),
        organizerId: exception.organizerId,
        seriesId,
        occurrenceIndex: exception.occurrenceIndex,
        cancelled: exception.cancelled,
        ...(exception.cancelled
          ? {}
          : this.createParticipants(
              this.getParticipants(exception),
              seriesGuests,
            )),
      },
    });
  }

  private async getReplacementExceptions(
    prisma: Prisma.TransactionClient,
    root: TEventWithParticipants,
    fields: TEventFields,
    changes?: IEventParticipantChanges,
  ): Promise<TEventWithParticipants[]> {
    if (fields.repeat !== root.repeat || root.repeat === ECalendarRepeat.none)
      return [];
    if (changes)
      await this.updateSeriesExceptions(prisma, root, fields, changes);
    return prisma.calendarEvent.findMany({
      where: { seriesId: root.id },
      include: eventParticipantFields,
    });
  }

  private getSeriesTiming(
    { root }: ICalendarTarget,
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

  private getEventFields(
    payload: CalendarEventDto,
    existing?: Pick<CalendarEvent, 'reminderOffsets' | 'isPrivate' | 'place'>,
  ): TEventFields {
    const { eventType = ECalendarEventType.meeting, treatment = null } =
      payload;
    const isTherapy = eventType === ECalendarEventType.therapy;
    if (isTherapy !== (treatment !== null)) {
      throw new BadRequestException('Select one treatment for a therapy event');
    }
    if (!isTherapy && payload.place != null) {
      throw new BadRequestException(
        'A place can only be set for therapy events',
      );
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
      reminderOffsets:
        payload.reminderOffsets ?? existing?.reminderOffsets ?? [],
      repeat: payload.repeat,
    };
  }

  private getParticipantChanges(
    payload: TParticipantSelection,
    event: TEventWithParticipants,
  ): IEventParticipantChanges {
    return {
      guests: this.getParticipantDelta(
        event.guests.map(({ userId }) => userId),
        payload.guestIds,
      ),
      patients: this.getParticipantDelta(
        event.patients.map(({ patientId }) => patientId),
        payload.patientIds,
      ),
    };
  }

  private getEventUpdateTime(
    event: TEventWithParticipants,
    fields: TEventFields,
    changes: IEventParticipantChanges,
  ): Date | undefined {
    if (!event.guests.length) return undefined;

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
    return detailsChanged || remindersChanged || participantsChanged
      ? new Date()
      : undefined;
  }

  private getGuestParticipantUpdate(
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

  private getParticipantUpdate(
    { guests, patients }: IEventParticipantChanges,
    eventUpdatedAt?: Date,
  ): Prisma.CalendarEventUpdateInput {
    return {
      guests: this.getGuestParticipantUpdate(guests, eventUpdatedAt),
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

  private async updateSeriesExceptions(
    prisma: Prisma.TransactionClient,
    event: TEventWithParticipants,
    fields: TEventFields,
    changes: IEventParticipantChanges,
  ): Promise<void> {
    if (event.repeat !== fields.repeat) {
      await prisma.calendarEvent.deleteMany({ where: { seriesId: event.id } });
      return;
    }
    if (event.repeat === ECalendarRepeat.none) return;

    await this.updateSeriesParticipants(prisma, event.id, changes);
    if (event.isPrivate !== fields.isPrivate) {
      await prisma.calendarEvent.updateMany({
        where: { seriesId: event.id, cancelled: false },
        data: { isPrivate: fields.isPrivate },
      });
    }
  }

  private async updateSeriesParticipants(
    prisma: Prisma.TransactionClient,
    seriesId: string,
    { guests, patients }: IEventParticipantChanges,
  ): Promise<void> {
    const occurrence = { seriesId, cancelled: false };
    if (guests.removed.length) {
      await prisma.calendarEventGuest.deleteMany({
        where: { event: occurrence, userId: { in: guests.removed } },
      });
    }
    if (patients.removed.length) {
      await prisma.calendarEventPatient.deleteMany({
        where: { event: occurrence, patientId: { in: patients.removed } },
      });
    }
    if (guests.added.length || patients.added.length) {
      await this.addSeriesParticipants(
        prisma,
        occurrence,
        guests.added,
        patients.added,
      );
    }
  }

  private async addSeriesParticipants(
    prisma: Prisma.TransactionClient,
    occurrence: Prisma.CalendarEventWhereInput,
    guestIds: string[],
    patientIds: string[],
  ): Promise<void> {
    const exceptions = await prisma.calendarEvent.findMany({
      where: occurrence,
      select: { id: true },
    });
    if (!exceptions.length) return;
    if (guestIds.length) {
      await prisma.calendarEventGuest.createMany({
        data: exceptions.flatMap(({ id }) =>
          guestIds.map((userId) => ({
            eventId: id,
            userId,
            followsSeries: true,
          })),
        ),
        skipDuplicates: true,
      });
    }
    if (patientIds.length) {
      await prisma.calendarEventPatient.createMany({
        data: exceptions.flatMap(({ id }) =>
          patientIds.map((patientId) => ({ eventId: id, patientId })),
        ),
        skipDuplicates: true,
      });
    }
  }

  private getParticipantDelta(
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

  private async validateParticipants(
    prisma: Prisma.TransactionClient,
    guestIds: string[],
    patientIds: string[],
    userId: string,
  ): Promise<void> {
    const [guestCount, patientCount] = await Promise.all([
      guestIds.length
        ? prisma.user.count({
            where: { id: { in: guestIds, not: userId }, deactivatedAt: null },
          })
        : 0,
      patientIds.length
        ? prisma.patient.count({
            where: {
              id: { in: patientIds },
              status: { in: selectablePatientStatuses },
            },
          })
        : 0,
    ]);
    if (guestCount !== guestIds.length || patientCount !== patientIds.length) {
      throw new BadRequestException(
        'One or more selected guests or patients are unavailable',
      );
    }
  }
}
