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
          guests: { create: payload.guestIds.map((id) => ({ userId: id })) },
          patients: {
            create: payload.patientIds.map((id) => ({ patientId: id })),
          },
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

      await this.updateSeriesExceptions(prisma, event, fields, changes);
      await prisma.calendarEvent.update({
        where: { id: event.id },
        data: { ...fields, ...this.getParticipantUpdate(changes) },
      });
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
      if (target.singleOccurrence) {
        await this.updateOccurrence(prisma, target, {
          ...target.source,
          ...timing,
        });
        return;
      }

      const startAt = this.getSeriesStart(target, timing);
      const endAt = new Date(
        startAt.getTime() + timing.endAt.getTime() - timing.startAt.getTime(),
      );
      await prisma.calendarEvent.update({
        where: { id: target.root.id },
        data: { startAt, endAt, allDay: timing.allDay },
      });
      if (target.source.id !== target.root.id) {
        await prisma.calendarEvent.update({
          where: { id: target.source.id },
          data: timing,
        });
      }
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

  private async updateOccurrence(
    prisma: Prisma.TransactionClient,
    { root, source, index }: ICalendarTarget,
    event: TEventFields,
    participants?: {
      selection: TParticipantSelection;
      changes: IEventParticipantChanges;
    },
  ): Promise<void> {
    const fields = this.getOccurrenceFields(event);
    if (source.id !== root.id) {
      await prisma.calendarEvent.update({
        where: { id: source.id },
        data: {
          ...fields,
          ...(participants && this.getParticipantUpdate(participants.changes)),
        },
      });
      return;
    }

    await prisma.calendarEvent.create({
      data: {
        ...fields,
        organizerId: root.organizerId,
        seriesId: root.id,
        occurrenceIndex: index,
        ...this.getOccurrenceParticipants(source, participants?.selection),
      },
    });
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

  private getOccurrenceParticipants(
    source: TEventWithParticipants,
    participants?: TParticipantSelection,
  ): Pick<Prisma.CalendarEventUncheckedCreateInput, 'guests' | 'patients'> {
    const invitedGuests = new Map(
      source.guests.map((guest) => [guest.userId, guest]),
    );
    const guestIds = participants?.guestIds ?? [...invitedGuests.keys()];
    const patientIds =
      participants?.patientIds ??
      source.patients.map(({ patientId }) => patientId);
    return {
      guests: {
        create: guestIds.map(
          (userId) => invitedGuests.get(userId) ?? { userId },
        ),
      },
      patients: { create: patientIds.map((patientId) => ({ patientId })) },
    };
  }

  private getSeriesStart(
    { root, source, index }: ICalendarTarget,
    timing: TEventTiming,
  ): Date {
    const previousStart = getEventTiming(
      source,
      source.id === root.id ? index : 0,
    ).startAt;
    const shifted =
      root.startAt.getTime() +
      (timing.startAt.getTime() - previousStart.getTime());
    return timing.allDay ? getCalendarDayStart(shifted) : new Date(shifted);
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

  private getParticipantUpdate({
    guests,
    patients,
  }: IEventParticipantChanges): Prisma.CalendarEventUpdateInput {
    return {
      guests:
        guests.added.length || guests.removed.length
          ? {
              deleteMany: guests.removed.length
                ? { userId: { in: guests.removed } }
                : undefined,
              create: guests.added.map((userId) => ({ userId })),
            }
          : undefined,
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
          guestIds.map((userId) => ({ eventId: id, userId })),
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
