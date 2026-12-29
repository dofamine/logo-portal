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
import { CalendarAlertSoundService } from '../src/app/shared/components/calendar-alert-settings/calendar-alert-sound.service';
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
    expect(playChime).toHaveBeenCalledExactlyOnceWith(
      'reminder',
      expect.any(Function),
    );

    vi.advanceTimersByTime(20_000);
    expect(get).toHaveBeenCalledTimes(2);
    expect(addBanner).toHaveBeenCalledTimes(2);
    expect(refreshCalendar).toHaveBeenCalledOnce();
    expect(playChime).toHaveBeenCalledOnce();
  });

  it('shows an acceptance toast with the guest name and plays the existing chime once', () => {
    get.mockReturnValue(
      of([
        {
          ...invitation,
          id: 'acceptance-1',
          type: 'acceptance',
          guestName: 'Test Guest',
        },
      ]),
    );
    calendarBrowserAlertService.watchAlerts('user-1', () => true);

    vi.advanceTimersByTime(20_000);
    expect(addBanner).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'calendar.eventAcceptedAlert',
        detail: 'Test Guest · Review',
      }),
    );
    expect(refreshCalendar).toHaveBeenCalledOnce();
    expect(playChime).toHaveBeenCalledExactlyOnceWith(
      'invitation',
      expect.any(Function),
    );
  });

  it('plays the chime once for an event update', () => {
    get.mockReturnValue(
      of([{ ...invitation, id: 'update-1', type: 'update' }]),
    );
    calendarBrowserAlertService.watchAlerts('user-1', () => true);

    vi.advanceTimersByTime(20_000);
    expect(addBanner).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ summary: 'calendar.eventUpdatedAlert' }),
    );
    expect(playChime).toHaveBeenCalledExactlyOnceWith(
      'invitation',
      expect.any(Function),
    );
  });

  it.each([true, false])(
    'honors sound preference %s when browser audio is unlocked',
    async (enabled) => {
      const start = vi.fn();
      const context = {
        state: 'running',
        currentTime: 0,
        createOscillator: () => ({
          frequency: { value: 0 },
          connect: (node: unknown) => node,
          start,
          stop: vi.fn(),
        }),
        createGain: () => ({
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        }),
      };
      vi.stubGlobal(
        'AudioContext',
        class {
          constructor() {
            return context;
          }
        },
      );
      const sounds = new CalendarAlertSoundService();
      let canPlay = true;
      sounds.playChime('invitation', () => canPlay);
      expect(start).not.toHaveBeenCalled();

      canPlay = enabled;
      expect(await sounds.enableSound()).toBe(true);
      expect(await sounds.enableSound()).toBe(true);
      expect(start).toHaveBeenCalledTimes(enabled ? 2 : 0);
    },
  );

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
    expect(playChime).toHaveBeenCalledExactlyOnceWith(
      'invitation',
      expect.any(Function),
    );
    injector.destroy();

    vi.advanceTimersByTime(40_000);
    expect(get).toHaveBeenCalledTimes(2);
  });
});
