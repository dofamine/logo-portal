import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  ECalendarEventType,
  ECalendarPlace,
  ECalendarRepeat,
  ECalendarResponse,
} from '../../generated/prisma/enums.js';
import { CalendarService } from './calendar.service.js';

describe('viewing another user’s calendar', () => {
  const viewerId = 'viewer';
  const colleague = { id: 'colleague', name: 'Test', surname: 'Colleague' };
  const start = new Date('2027-01-05T08:00:00Z');
  const end = new Date('2027-01-05T09:00:00Z');
  const query = { start: start.toISOString(), end: end.toISOString() };
  const event = {
    id: 'event',
    organizerId: colleague.id,
    organizer: { ...colleague, email: 'colleague@example.test' },
    seriesId: null,
    occurrenceIndex: null,
    startAt: start,
    endAt: end,
    allDay: false,
    title: 'Patient appointment',
    description: 'Clinical notes',
    isPrivate: false,
    eventType: ECalendarEventType.meeting,
    treatment: null,
    reminderOffsets: [],
    repeat: ECalendarRepeat.none,
    guests: [],
    patients: [
      { patient: { id: 'patient', name: 'Test', surname: 'Patient' } },
    ],
    exceptions: [],
  };
  const prismaService = {
    user: { findFirst: vi.fn() },
    calendarEvent: { findMany: vi.fn() },
  };
  const calendarService = new CalendarService(
    prismaService as unknown as PrismaService,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    prismaService.user.findFirst.mockResolvedValue({ id: colleague.id });
  });

  it('returns full event details even when the viewer is not a participant', async () => {
    prismaService.calendarEvent.findMany.mockResolvedValue([event]);

    await expect(
      calendarService.getUserOccurrences(query, colleague.id, viewerId),
    ).resolves.toEqual([
      expect.objectContaining({
        id: event.id,
        start,
        end,
        title: event.title,
        description: event.description,
        patients: [event.patients[0].patient],
        editable: false,
        response: null,
      }),
    ]);
  });

  it('allows the viewer to read a shared event without editing or responding', async () => {
    prismaService.calendarEvent.findMany.mockResolvedValue([
      {
        ...event,
        guests: [
          {
            user: { id: viewerId, name: 'Test', surname: 'Viewer' },
            status: ECalendarResponse.pending,
          },
        ],
      },
    ]);

    await expect(
      calendarService.getUserOccurrences(query, colleague.id, viewerId),
    ).resolves.toEqual([
      expect.objectContaining({
        title: event.title,
        editable: false,
        response: null,
      }),
    ]);
  });

  it.each([false, true])(
    'lets the organizer edit an event on a guest calendar (private: %s)',
    async (isPrivate) => {
      const organizer = {
        id: viewerId,
        name: 'Test',
        surname: 'Viewer',
        email: 'viewer@example.test',
      };
      prismaService.calendarEvent.findMany.mockResolvedValue([
        {
          ...event,
          isPrivate,
          organizer,
          organizerId: viewerId,
          guests: [
            {
              user: { ...colleague, email: 'colleague@example.test' },
              status: ECalendarResponse.confirmed,
            },
          ],
        },
      ]);

      await expect(
        calendarService.getUserOccurrences(query, colleague.id, viewerId),
      ).resolves.toEqual([
        expect.objectContaining({
          id: event.id,
          isOrganizer: true,
          editable: true,
        }),
      ]);
    },
  );

  it('returns only timing for a private event on another user’s calendar or a patient calendar', async () => {
    prismaService.calendarEvent.findMany.mockResolvedValue([
      { ...event, isPrivate: true },
    ]);
    const busy = { busy: true, start, end, allDay: false };

    await expect(
      calendarService.getUserOccurrences(query, colleague.id, viewerId),
    ).resolves.toStrictEqual([busy]);
    await expect(
      calendarService.getOccurrences(
        { ...query, patientId: 'patient' },
        viewerId,
      ),
    ).resolves.toStrictEqual([busy]);
    await expect(
      calendarService.getOccurrences(query, colleague.id),
    ).resolves.toEqual([
      expect.objectContaining({
        title: event.title,
        isPrivate: true,
        editable: true,
      }),
    ]);
  });

  it.each([
    ECalendarResponse.pending,
    ECalendarResponse.confirmed,
    ECalendarResponse.declined,
  ])(
    'applies private-event visibility to guests with status %s',
    async (status) => {
      prismaService.calendarEvent.findMany.mockResolvedValue([
        {
          ...event,
          isPrivate: true,
          guests: [
            {
              user: { id: viewerId, name: 'Test', surname: 'Viewer' },
              status,
            },
          ],
        },
      ]);

      const items = await calendarService.getUserOccurrences(
        query,
        colleague.id,
        viewerId,
      );
      if (status === ECalendarResponse.declined) {
        expect(items).toStrictEqual([
          { busy: true, start, end, allDay: false },
        ]);
        return;
      }

      expect(items).toEqual([
        expect.objectContaining({
          title: event.title,
          editable: false,
          response: null,
        }),
      ]);
    },
  );

  it('rejects calendars for missing or deactivated users', async () => {
    prismaService.user.findFirst.mockResolvedValue(null);

    await expect(
      calendarService.getUserOccurrences(query, colleague.id, viewerId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prismaService.calendarEvent.findMany).not.toHaveBeenCalled();
  });

  it('lists bookings across users with a place, hiding private details from non-participants', async () => {
    prismaService.calendarEvent.findMany.mockResolvedValue([
      { ...event, place: null },
      { ...event, place: ECalendarPlace.room1 },
      { ...event, isPrivate: true, place: ECalendarPlace.online },
    ]);

    await expect(
      calendarService.getWorkloadOccurrences(query, viewerId),
    ).resolves.toStrictEqual([
      expect.objectContaining({
        title: event.title,
        place: ECalendarPlace.room1,
        editable: false,
      }),
      { busy: true, start, end, allDay: false, place: ECalendarPlace.online },
    ]);
    expect(prismaService.calendarEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          cancelled: false,
          startAt: { lt: end },
          OR: [
            { endAt: { gt: start } },
            { repeat: { not: ECalendarRepeat.none } },
          ],
          place: { not: null },
        },
      }),
    );
  });

  it.each([
    ECalendarResponse.pending,
    ECalendarResponse.confirmed,
    ECalendarResponse.declined,
  ])(
    'uses the calendar privacy rules for workload guests with response %s',
    async (status) => {
      const place = ECalendarPlace.room2;
      prismaService.calendarEvent.findMany.mockResolvedValue([
        {
          ...event,
          place,
          isPrivate: true,
          guests: [
            { user: { id: viewerId, name: 'Test', surname: 'Viewer' }, status },
          ],
        },
      ]);

      const items = await calendarService.getWorkloadOccurrences(
        query,
        viewerId,
      );
      expect(items).toStrictEqual(
        status === ECalendarResponse.declined
          ? [{ busy: true, start, end, allDay: false, place }]
          : [
              expect.objectContaining({
                title: event.title,
                place,
                editable: false,
                response: status,
              }),
            ],
      );
    },
  );
});
