import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  ECalendarEventType,
  ECalendarRepeat,
} from '../../generated/prisma/enums.js';
import {
  getCalendarTiming,
  getEventTiming,
  selectablePatientStatuses,
} from './calendar-event.js';
import {
  getEventFields,
  getOccurrenceChange,
  getOccurrenceFields,
  getSeriesTiming,
  hasTimingChanged,
  type TEventFields,
  type TEventTiming,
} from './calendar-event-change.js';
import {
  eventParticipantFields,
  getInheritedParticipantCreateData,
  getParticipantChanges,
  getParticipantCreateData,
  getParticipants,
  getParticipantUpdateData,
  hasGuestVisibleChanges,
  type IEventParticipantChanges,
  type TEventWithParticipants,
  type TParticipantSelection,
} from './calendar-participant-changes.js';
import type {
  CalendarEventDto,
  CalendarScopeDto,
  CalendarTimingDto,
} from './dto/calendar-event.dto.js';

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
    const fields = getEventFields(payload);
    if (fields.eventType === ECalendarEventType.therapy) {
      if (!fields.place)
        throw new BadRequestException('Select a place for a therapy event');
      if (!payload.patientIds.length) {
        throw new BadRequestException(
          'Select at least one patient for a therapy event',
        );
      }
    }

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
          ...getParticipantCreateData(payload),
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
      const fields = getEventFields(payload, event);
      const changes = getParticipantChanges(payload, event);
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
      if (!hasTimingChanged(previousTiming, timing)) return;

      if (target.singleOccurrence) {
        await this.updateOccurrence(prisma, target, { ...source, ...timing });
        return;
      }

      await this.replaceSeries(
        prisma,
        root,
        {
          ...getOccurrenceFields(root),
          repeat: root.repeat,
          ...getSeriesTiming(root, previousTiming, timing),
        },
        getParticipants(root),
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
    if (hasTimingChanged(event, fields)) {
      await this.replaceSeries(prisma, event, fields, selection, changes);
      return;
    }

    await this.updateSeriesExceptions(prisma, event, fields, changes);
    const eventUpdatedAt = hasGuestVisibleChanges(event, fields, changes)
      ? new Date()
      : undefined;
    await prisma.calendarEvent.update({
      where: { id: event.id },
      data: {
        ...fields,
        ...getParticipantUpdateData(changes, eventUpdatedAt),
      },
    });
  }

  private async updateOccurrence(
    prisma: Prisma.TransactionClient,
    { root, source, index }: ICalendarTarget,
    event: TEventFields,
    participants?: IOccurrenceParticipants,
  ): Promise<void> {
    const change = getOccurrenceChange(
      source,
      index,
      source.id !== root.id,
      event,
    );
    const eventUpdatedAt = change.reissueInvitations
      ? undefined
      : this.getOccurrenceUpdateTime(source, event, participants);
    if (change.operation === 'update') {
      await prisma.calendarEvent.update({
        where: { id: source.id },
        data: {
          ...getOccurrenceFields(event),
          ...(participants &&
            getParticipantUpdateData(participants.changes, eventUpdatedAt)),
        },
      });
      return;
    }

    if (change.operation === 'replace')
      await prisma.calendarEvent.delete({ where: { id: source.id } });
    const selection = participants?.selection ?? getParticipants(source);
    await prisma.calendarEvent.create({
      data: {
        ...getOccurrenceFields(event),
        organizerId: root.organizerId,
        seriesId: root.id,
        occurrenceIndex: index,
        ...(change.reissueInvitations
          ? getParticipantCreateData(selection)
          : getInheritedParticipantCreateData(
              source,
              selection,
              eventUpdatedAt,
            )),
      },
    });
  }

  private getOccurrenceUpdateTime(
    source: TEventWithParticipants,
    event: TEventFields,
    participants?: IOccurrenceParticipants,
  ): Date | undefined {
    if (!participants) return undefined;
    const changed = hasGuestVisibleChanges(
      source,
      { ...event, repeat: source.repeat },
      participants.changes,
    );
    return changed ? new Date() : undefined;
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
        ...getParticipantCreateData(selection),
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
        ...getOccurrenceFields({ ...exception, startAt, endAt, allDay }),
        organizerId: exception.organizerId,
        seriesId,
        occurrenceIndex: exception.occurrenceIndex,
        cancelled: exception.cancelled,
        ...(exception.cancelled
          ? {}
          : getParticipantCreateData(getParticipants(exception), seriesGuests)),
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
