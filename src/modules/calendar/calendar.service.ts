import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  type ECalendarEventType,
  type ECalendarPlace,
  type ECalendarReminderOffset,
  ECalendarRepeat,
  ECalendarResponse,
  type ETreatment,
} from '../../generated/prisma/enums.js';
import type {
  CalendarEventsQueryDto,
  CalendarRangeDto,
  CalendarResponseDto,
} from './dto/calendar-event.dto.js';
import {
  calendarPeople,
  calendarPersonFields,
  calendarUserFields,
  getCalendarEventFilter,
  getCalendarRange,
  getCalendarScheduleFilter,
  getCalendarUser,
  getEventTiming,
  getOccurrenceIndexes,
  selectablePatientStatuses,
  type TCalendarEventWithPeople,
  type TCalendarPerson,
  type TCalendarRange,
} from './calendar-event.js';
import {
  CALENDAR_DAY_MS,
  CALENDAR_MAX_RANGE_DAYS,
} from './calendar.constants.js';

const directoryOrder = [
  { surname: 'asc' },
  { name: 'asc' },
  { id: 'asc' },
] as const;

export interface ICalendarOptions {
  patients: TCalendarPerson[];
  guests: TCalendarPerson[];
}

export interface ICalendarOccurrence {
  id: string;
  seriesId: string | null;
  index: number;
  start: Date;
  end: Date;
  allDay: boolean;
  title: string;
  description: string;
  isPrivate: boolean;
  eventType: ECalendarEventType;
  treatment: ETreatment | null;
  place: ECalendarPlace | null;
  reminderOffsets: ECalendarReminderOffset[];
  repeat: ECalendarRepeat;
  organizer: TCalendarPerson;
  patients: TCalendarPerson[];
  guests: { person: TCalendarPerson; status: ECalendarResponse }[];
  editable: boolean;
  isOrganizer: boolean;
  response: ECalendarResponse | null;
}

type TOccurrenceDates = Pick<
  ICalendarOccurrence,
  'index' | 'start' | 'end' | 'allDay'
>;

interface ICalendarBusyBlock extends Omit<TOccurrenceDates, 'index'> {
  busy: true;
}

export type TCalendarItem = ICalendarOccurrence | ICalendarBusyBlock;

export type TWorkloadItem = TCalendarItem & { place: ECalendarPlace };

interface IScheduledEvent {
  event: TCalendarEventWithPeople;
  dates: TOccurrenceDates[];
}

@Injectable()
export class CalendarService {
  constructor(private readonly prismaService: PrismaService) {}

  async getOptions(userId: string): Promise<ICalendarOptions> {
    const [patients, guests] = await Promise.all([
      this.prismaService.patient.findMany({
        where: { status: { in: selectablePatientStatuses } },
        select: calendarPersonFields,
        orderBy: [...directoryOrder],
      }),
      this.getCalendarUsers(userId),
    ]);
    return { patients, guests };
  }

  async getCalendarUsers(userId: string): Promise<TCalendarPerson[]> {
    const users = await this.prismaService.user.findMany({
      where: { id: { not: userId }, deactivatedAt: null },
      select: calendarUserFields,
      orderBy: [...directoryOrder],
    });
    return users.map(getCalendarUser);
  }

  getOccurrences(
    query: CalendarEventsQueryDto,
    userId: string,
  ): Promise<TCalendarItem[]> {
    return this.getCalendarItems(query, userId, userId, query.patientId);
  }

  async getWorkloadOccurrences(
    query: CalendarRangeDto,
    viewerId: string,
  ): Promise<TWorkloadItem[]> {
    const range = this.getValidatedCalendarRange(query);
    const events = await this.getScheduledEvents(range, {
      ...getCalendarScheduleFilter(range),
      place: { not: null },
    });

    return events.flatMap(({ event, dates }): TWorkloadItem[] => {
      const { place } = event;
      if (!place) return [];
      if (!this.canViewEventDetails(event, viewerId)) {
        return dates.map((timing) => ({ ...this.getBusyBlock(timing), place }));
      }

      const details = this.getOccurrenceDetails(event, viewerId);
      return dates.map((timing) => ({
        ...details,
        ...timing,
        place,
        editable: false,
      }));
    });
  }

  async getUserOccurrences(
    query: CalendarRangeDto,
    calendarUserId: string,
    viewerId: string,
  ): Promise<TCalendarItem[]> {
    if (calendarUserId === viewerId)
      return this.getOccurrences(query, viewerId);

    const calendarUser = await this.prismaService.user.findFirst({
      where: { id: calendarUserId, deactivatedAt: null },
      select: { id: true },
    });
    if (!calendarUser) throw new NotFoundException('Calendar user not found');

    return this.getCalendarItems(query, calendarUserId, viewerId);
  }

  async getSeries(id: string, userId: string): Promise<ICalendarOccurrence> {
    const event = await this.prismaService.calendarEvent.findFirst({
      where: { id, organizerId: userId, seriesId: null },
      include: calendarPeople,
    });
    if (!event) throw new NotFoundException('Event not found');
    return {
      ...this.getOccurrenceDetails(event, userId),
      ...this.getOccurrenceDates(event, 0),
    };
  }

  async updateGuestResponse(
    id: string,
    userId: string,
    payload: CalendarResponseDto,
  ): Promise<void> {
    await this.prismaService.$transaction(async (prisma) => {
      const guestKey = { eventId: id, userId };
      const invitation = await prisma.calendarEventGuest.findUnique({
        where: { eventId_userId: guestKey },
        select: { event: { select: { seriesId: true } } },
      });
      if (!invitation) throw new NotFoundException('Invitation not found');

      const seriesId = invitation.event.seriesId;
      await prisma.$queryRaw`SELECT id FROM calendar_events WHERE id = ${seriesId ?? id} FOR UPDATE`;
      await this.setGuestResponse(prisma, guestKey, seriesId, payload.status);
    });
  }

  private async setGuestResponse(
    prisma: Prisma.TransactionClient,
    guestKey: { eventId: string; userId: string },
    seriesId: string | null,
    status: CalendarResponseDto['status'],
  ): Promise<void> {
    const guest = await prisma.calendarEventGuest.findFirst({
      where: { ...guestKey, event: { cancelled: false } },
      select: { status: true },
    });
    if (!guest) throw new NotFoundException('Invitation not found');
    if (guest.status === status) return;

    await prisma.calendarEventGuest.update({
      where: { eventId_userId: guestKey },
      data: {
        status,
        acceptedAt: status === ECalendarResponse.confirmed ? new Date() : null,
      },
    });
    if (seriesId) return;

    await prisma.calendarEventGuest.updateMany({
      where: {
        userId: guestKey.userId,
        followsSeries: true,
        event: { seriesId: guestKey.eventId, cancelled: false },
      },
      data: { status, acceptedAt: null },
    });
  }

  private async getCalendarItems(
    query: CalendarRangeDto,
    calendarUserId: string,
    viewerId: string,
    patientId?: string,
  ): Promise<TCalendarItem[]> {
    const range = this.getValidatedCalendarRange(query);
    const events = await this.getScheduledEvents(
      range,
      getCalendarEventFilter(range, calendarUserId, patientId),
    );
    const showGuestResponse = calendarUserId === viewerId;
    return events.flatMap(({ event, dates }): TCalendarItem[] => {
      if (!this.canViewEventDetails(event, viewerId)) {
        return dates.map((timing) => this.getBusyBlock(timing));
      }

      const details = this.getOccurrenceDetails(
        event,
        viewerId,
        showGuestResponse,
      );
      return dates.map((timing) => ({ ...details, ...timing }));
    });
  }

  private getBusyBlock({
    start,
    end,
    allDay,
  }: TOccurrenceDates): ICalendarBusyBlock {
    return { busy: true, start, end, allDay };
  }

  private canViewEventDetails(
    event: TCalendarEventWithPeople,
    viewerId: string,
  ): boolean {
    return (
      !event.isPrivate ||
      event.organizerId === viewerId ||
      event.guests.some(
        ({ user, status }) =>
          user.id === viewerId && status !== ECalendarResponse.declined,
      )
    );
  }

  private getValidatedCalendarRange(query: CalendarRangeDto): TCalendarRange {
    const range = getCalendarRange(query);
    if (
      range.endAt.getTime() - range.startAt.getTime() >
      CALENDAR_MAX_RANGE_DAYS * CALENDAR_DAY_MS
    ) {
      throw new BadRequestException(
        `Calendar range must be at most ${CALENDAR_MAX_RANGE_DAYS} days`,
      );
    }
    return range;
  }

  private async getScheduledEvents(
    range: TCalendarRange,
    where: Prisma.CalendarEventWhereInput,
  ): Promise<IScheduledEvent[]> {
    const events = await this.prismaService.calendarEvent.findMany({
      where,
      include: {
        ...calendarPeople,
        exceptions: { select: { occurrenceIndex: true } },
      },
    });

    return events.flatMap((event) => {
      const indexes = getOccurrenceIndexes(
        event,
        range,
        new Set(event.exceptions.map(({ occurrenceIndex }) => occurrenceIndex)),
      );
      if (!indexes.length) return [];
      return [
        {
          event,
          dates: indexes.map((index) => this.getOccurrenceDates(event, index)),
        },
      ];
    });
  }

  private getOccurrenceDetails(
    event: TCalendarEventWithPeople,
    userId: string,
    showGuestResponse = true,
  ): Omit<ICalendarOccurrence, keyof TOccurrenceDates> {
    const isOrganizer = event.organizerId === userId;
    return {
      id: event.id,
      seriesId: event.seriesId,
      title: event.title,
      description: event.description,
      isPrivate: event.isPrivate,
      eventType: event.eventType,
      treatment: event.treatment,
      place: event.place,
      reminderOffsets: event.reminderOffsets,
      repeat: event.repeat,
      organizer: getCalendarUser(event.organizer),
      patients: event.patients.map(({ patient }) => patient),
      guests: event.guests.map(({ user, status }) => ({
        person: getCalendarUser(user),
        status,
      })),
      editable: isOrganizer,
      isOrganizer,
      response: showGuestResponse
        ? (event.guests.find(({ user }) => user.id === userId)?.status ?? null)
        : null,
    };
  }

  private getOccurrenceDates(
    event: TCalendarEventWithPeople,
    index: number,
  ): TOccurrenceDates {
    const { startAt, endAt, allDay } = getEventTiming(event, index);
    return {
      index: event.occurrenceIndex ?? index,
      start: startAt,
      end: endAt,
      allDay,
    };
  }
}
