import '@angular/compiler';
import type { HttpClient } from '@angular/common/http';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
} from '@angular/core';
import type { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LanguageService } from '../src/app/core/i18n/language.service';
import { CalendarRefreshService } from '../src/app/core/services/calendar-refresh.service';
import type { CalendarAlertSoundService } from '../src/app/shared/components/calendar-alert-settings/calendar-alert-sound.service';
import { CalendarBrowserAlertService } from '../src/app/shared/components/calendar-alert-settings/calendar-browser-alert.service';

const invitation = {
  id: 'invitation-1',
  type: 'invitation',
  title: 'Review',
  start: null,
  allDay: false,
};
const reminder = { ...invitation, id: 'reminder-1', type: 'reminder' };

class TestDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
}

describe('browser calendar alerts', () => {
  const get = vi.fn();
  const addBanner = vi.fn();
  const playChime = vi.fn();
  const refreshCalendar = vi.fn();
  let injector: EnvironmentInjector;
  let document: TestDocument;
  let calendarBrowserAlertService: CalendarBrowserAlertService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string): string | null => storage.get(key) ?? null,
      setItem: (key: string, value: string): void => {
        storage.set(key, value);
      },
    });
    injector = createEnvironmentInjector(
      [],
      null as unknown as EnvironmentInjector,
    );
    document = new TestDocument();
    const calendarRefreshService = new CalendarRefreshService();
    calendarRefreshService.refreshRequested$.subscribe(refreshCalendar);
    calendarBrowserAlertService = new CalendarBrowserAlertService(
      { get } as unknown as HttpClient,
      { add: addBanner } as unknown as MessageService,
      { translate: (key: string): string => key } as LanguageService,
      { playChime } as unknown as CalendarAlertSoundService,
      calendarRefreshService,
      injector.get(DestroyRef),
      document as unknown as Document,
    );
  });

  afterEach(() => {
    if (!injector.destroyed) injector.destroy();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('displays a batch once and refreshes the calendar once using the reminder sound', () => {
    get.mockReturnValue(of([invitation, reminder]));
    calendarBrowserAlertService.watchAlerts('user-1', () => true);

    vi.advanceTimersByTime(0);
    expect(get).toHaveBeenCalledExactlyOnceWith('/api/calendar/alerts');
    expect(addBanner).toHaveBeenCalledTimes(2);
    expect(refreshCalendar).toHaveBeenCalledOnce();
    expect(playChime).toHaveBeenCalledExactlyOnceWith('reminder');

    vi.advanceTimersByTime(20_000);
    expect(get).toHaveBeenCalledTimes(2);
    expect(addBanner).toHaveBeenCalledTimes(2);
    expect(refreshCalendar).toHaveBeenCalledOnce();
    expect(playChime).toHaveBeenCalledOnce();
  });

  it('still displays alerts and refreshes the calendar when sound is muted', () => {
    get.mockReturnValue(of([invitation]));
    calendarBrowserAlertService.watchAlerts('user-1', () => false);

    vi.advanceTimersByTime(0);
    expect(addBanner).toHaveBeenCalledOnce();
    expect(refreshCalendar).toHaveBeenCalledOnce();
    expect(playChime).not.toHaveBeenCalled();
  });

  it('polls when the tab becomes visible, retries failed checks and stops when destroyed', () => {
    document.visibilityState = 'hidden';
    get
      .mockReturnValueOnce(throwError(() => new Error('Offline')))
      .mockReturnValue(of([invitation]));
    calendarBrowserAlertService.watchAlerts('user-1', () => true);

    vi.advanceTimersByTime(20_000);
    expect(get).not.toHaveBeenCalled();

    document.visibilityState = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    expect(get).toHaveBeenCalledOnce();
    expect(addBanner).not.toHaveBeenCalled();

    vi.advanceTimersByTime(20_000);
    expect(addBanner).toHaveBeenCalledOnce();
    expect(playChime).toHaveBeenCalledExactlyOnceWith('invitation');
    injector.destroy();

    vi.advanceTimersByTime(40_000);
    expect(get).toHaveBeenCalledTimes(2);
  });
});
