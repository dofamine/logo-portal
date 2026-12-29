import '@angular/compiler';
import type { BreakpointObserver } from '@angular/cdk/layout';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
  runInInjectionContext,
  signal,
} from '@angular/core';
import {
  ECalendarEventType,
  EPatientStatus,
} from '../../src/generated/prisma/enums';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LanguageService } from '../src/app/core/i18n/language.service';
import { CalendarRefreshService } from '../src/app/core/services/calendar-refresh.service';
import type { ThemeService } from '../src/app/core/services/theme.service';
import type { UnsavedChangesService } from '../src/app/core/services/unsaved-changes.service';
import {
  getCalendarGuestStatuses,
  type ICalendarOccurrence,
} from '../src/app/pages/calendar/calendar.model';
import { CalendarPage } from '../src/app/pages/calendar/calendar.page';
import type { CalendarApiService } from '../src/app/pages/calendar/services/calendar-api.service';

describe('calendar page', () => {
  const refetchEvents = vi.fn();
  const createEvent = vi.fn();
  const deleteEvent = vi.fn();
  const colleague = { id: 'colleague', name: 'Test', surname: 'Colleague' };
  const patient = {
    id: 'patient-1',
    name: 'Jane',
    surname: 'Doe',
    status: EPatientStatus.active,
  };
  let injector: EnvironmentInjector;
  let calendarRefreshService: CalendarRefreshService;

  beforeEach(() => {
    vi.useFakeTimers();
    refetchEvents.mockClear();
    createEvent.mockReset().mockResolvedValue(undefined);
    deleteEvent.mockReset().mockResolvedValue(undefined);
    injector = createEnvironmentInjector(
      [],
      null as unknown as EnvironmentInjector,
    );
    calendarRefreshService = new CalendarRefreshService();
  });

  afterEach(() => {
    if (!injector.destroyed) injector.destroy();
    vi.useRealTimers();
  });

  function mountCalendar(
    context: 'personal' | 'dashboard' | 'patient',
  ): CalendarPage {
    const page = runInInjectionContext(
      injector,
      () =>
        new CalendarPage(
          {
            getCalendarUsers: async () => [colleague],
            getOptions: async () => ({ patients: [], guests: [colleague] }),
            createEvent,
            deleteEvent,
          } as unknown as CalendarApiService,
          {
            translate: (key: string) =>
              key === 'calendar.busy' ? 'Busy' : key,
            language: () => 'en',
          } as LanguageService,
          {} as ThemeService,
          {
            observe: () => of({ matches: false }),
            isMatched: () => false,
          } as unknown as BreakpointObserver,
          {} as UnsavedChangesService,
          calendarRefreshService,
          injector.get(DestroyRef),
        ),
    );
    Object.assign(page, {
      calendar: signal({
        getApi: () => ({
          refetchEvents,
          getDate: () => new Date('2027-01-05T08:00:00Z'),
          unselect: () => undefined,
        }),
      }),
      upcomingList: signal(context === 'dashboard'),
      patient: signal(context === 'patient' ? patient : null),
    });
    page.ngOnInit();
    return page;
  }

  it.each(['personal', 'dashboard', 'patient'] as const)(
    'refreshes the %s calendar every 60 seconds and immediately on an alert',
    (context) => {
      mountCalendar(context);

      vi.advanceTimersByTime(59_999);
      expect(refetchEvents).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(refetchEvents).toHaveBeenCalledTimes(1);

      calendarRefreshService.requestRefresh();
      expect(refetchEvents).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(60_000);
      expect(refetchEvents).toHaveBeenCalledTimes(3);
    },
  );

  it('does not refresh the calendar after it is closed', () => {
    mountCalendar('personal');
    injector.destroy();

    calendarRefreshService.requestRefresh();
    vi.advanceTimersByTime(120_000);
    expect(refetchEvents).not.toHaveBeenCalled();
  });

  it('requires the selected colleague as a guest when creating from their calendar', async () => {
    const page = mountCalendar('personal');
    await page['loadCalendarUsers']();
    page['selectedCalendarUserId'].set(colleague.id);

    page['createEvent']();
    const editor = page['editor']();
    expect(editor?.requiredGuest).toEqual(colleague);

    await page['submitEvent']({
      ...editor!.initial,
      title: 'Private meeting',
      isPrivate: true,
      guestIds: ['another-guest'],
    });
    expect(createEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        isPrivate: true,
        guestIds: [colleague.id, 'another-guest'],
      }),
    );
  });

  it('links patient context to a Meeting created on a patient calendar', async () => {
    const page = mountCalendar('patient');

    page['createEvent']();
    const { initial } = page['editor']()!;
    expect(initial.isPrivate).toBe(false);

    await page['submitEvent']({
      ...initial,
      title: 'Patient meeting',
      eventType: ECalendarEventType.meeting,
      patientIds: [],
    });
    expect(createEvent).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        eventType: ECalendarEventType.meeting,
        patientIds: [patient.id],
      }),
    );
  });

  it('lets the organizer edit and delete an event while viewing a guest calendar', async () => {
    const page = mountCalendar('personal');
    page['selectedCalendarUserId'].set(colleague.id);
    const event: ICalendarOccurrence = {
      id: 'organizer-event',
      seriesId: null,
      index: 0,
      start: '2027-01-05T08:00:00Z',
      end: '2027-01-05T09:00:00Z',
      allDay: false,
      title: 'Meeting',
      description: '',
      isPrivate: false,
      repeat: 'none',
      eventType: ECalendarEventType.meeting,
      treatment: null,
      place: null,
      reminderOffsets: [],
      organizer: { id: 'viewer', name: 'Test', surname: 'Viewer' },
      guests: [{ person: colleague, status: 'confirmed' }],
      patients: [],
      editable: true,
      isOrganizer: true,
      response: null,
    };

    page['editEvent'](event);
    expect(page['editor']()?.event).toBe(event);
    page['closeDialogs']();

    page['deleteEvent']({ ...event, editable: false });
    expect(page['scopePrompt']()).toBeNull();

    page['deleteEvent'](event);
    await page['applyScope']('series');
    expect(deleteEvent).toHaveBeenCalledExactlyOnceWith(event, 'series');
  });

  it('renders a Busy block with its time range and without a clickable event', () => {
    const page = mountCalendar('patient');
    const event = page['getEventInput']({
      busy: true,
      start: '2027-01-05T08:00:00Z',
      end: '2027-01-05T09:00:00Z',
      allDay: false,
    });
    expect(event).toMatchObject({
      title: 'Busy',
      editable: false,
      className: 'calendar-event-busy',
      extendedProps: { busyTime: expect.stringMatching(/09:00.*10:00/) },
    });
    expect(event.extendedProps).not.toHaveProperty('occurrence');
  });

  it('shows only nonzero statuses to organizers and omits the count for a single guest', () => {
    const guest = { person: colleague, status: 'confirmed' } as const;
    const event = { isOrganizer: true, guests: [guest] } as ICalendarOccurrence;
    expect(getCalendarGuestStatuses(event)).toEqual([
      expect.objectContaining({ icon: 'pi-check', count: 1, showCount: false }),
    ]);
    const guests = [guest, { ...guest, status: 'pending' as const }, guest];
    expect(getCalendarGuestStatuses({ ...event, guests })).toEqual([
      expect.objectContaining({ icon: 'pi-check', count: 2, showCount: true }),
      expect.objectContaining({ icon: 'pi-clock', count: 1, showCount: true }),
    ]);
    expect(
      getCalendarGuestStatuses({ ...event, isOrganizer: false, guests }),
    ).toEqual([]);
  });
});
