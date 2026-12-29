import '@angular/compiler';
import type { BreakpointObserver } from '@angular/cdk/layout';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { EPatientStatus } from '../../src/generated/prisma/enums';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LanguageService } from '../src/app/core/i18n/language.service';
import { CalendarRefreshService } from '../src/app/core/services/calendar-refresh.service';
import type { ThemeService } from '../src/app/core/services/theme.service';
import type { UnsavedChangesService } from '../src/app/core/services/unsaved-changes.service';
import { CalendarPage } from '../src/app/pages/calendar/calendar.page';
import type { CalendarApiService } from '../src/app/pages/calendar/services/calendar-api.service';

describe('calendar refresh', () => {
  const refetchEvents = vi.fn();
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

  function mountCalendar(context: 'personal' | 'dashboard' | 'patient'): void {
    const page = runInInjectionContext(
      injector,
      () =>
        new CalendarPage(
          { getCalendarUsers: async () => [] } as unknown as CalendarApiService,
          {} as LanguageService,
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
      calendar: signal({ getApi: () => ({ refetchEvents }) }),
      upcomingList: signal(context === 'dashboard'),
      patient: signal(context === 'patient' ? patient : null),
    });
    page.ngOnInit();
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
});
