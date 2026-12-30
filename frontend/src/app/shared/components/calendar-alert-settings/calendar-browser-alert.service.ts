import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DestroyRef, Inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import {
  catchError,
  EMPTY,
  exhaustMap,
  filter,
  fromEvent,
  merge,
  timeout,
  timer,
} from 'rxjs';
import { LanguageService } from '../../../core/i18n/language.service';
import { CalendarRefreshService } from '../../../core/services/calendar-refresh.service';
import { calendarTimeZone } from '../../../features/scheduling/calendar.constants';
import { CalendarAlertSoundService } from './calendar-alert-sound.service';
import {
  getCalendarAlertSetting,
  getCalendarAlertStorageKey,
  setCalendarAlertSetting,
} from './calendar-alert-storage';

interface ICalendarAlert {
  id: string;
  type: 'invitation' | 'reminder' | 'acceptance' | 'update';
  guestName?: string;
  title: string;
  start: string | null;
  allDay: boolean;
}

const alertTranslations = {
  invitation: 'calendar.newInvitationAlert',
  reminder: 'calendar.eventReminderAlert',
  acceptance: 'calendar.eventAcceptedAlert',
  update: 'calendar.eventUpdatedAlert',
} satisfies Record<ICalendarAlert['type'], string>;

const checkIntervalMs = 20_000;
const seenAlertLifetimeMs = 2 * 24 * 60 * 60_000;

@Injectable()
export class CalendarBrowserAlertService {
  private readonly seenAlerts = new Map<string, number>();

  constructor(
    private readonly http: HttpClient,
    private readonly messageService: MessageService,
    private readonly languageService: LanguageService,
    private readonly calendarAlertSoundService: CalendarAlertSoundService,
    private readonly calendarRefreshService: CalendarRefreshService,
    private readonly destroyRef: DestroyRef,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {}

  watchAlerts(userId: string, canPlaySound: () => boolean): void {
    merge(
      timer(0, checkIntervalMs),
      fromEvent(this.document, 'visibilitychange'),
    )
      .pipe(
        filter(() => this.document.visibilityState === 'visible'),
        exhaustMap(() =>
          this.http.get<ICalendarAlert[]>('/api/calendar/alerts').pipe(
            timeout(checkIntervalMs),
            catchError(() => EMPTY),
          ),
        ),
        filter((alerts) => alerts.length > 0),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((alerts) => {
        void this.deliverAlerts(userId, alerts, canPlaySound);
      });
  }

  private async deliverAlerts(
    userId: string,
    alerts: ICalendarAlert[],
    canPlaySound: () => boolean,
  ): Promise<void> {
    const key = getCalendarAlertStorageKey(userId, 'seen');
    const deliver = (): void => this.showNewAlerts(key, alerts, canPlaySound);

    const locks = this.document.defaultView?.navigator.locks;
    if (locks) {
      await locks.request(key, deliver).catch(() => deliver());
    } else {
      deliver();
    }
  }

  private showNewAlerts(
    key: string,
    alerts: ICalendarAlert[],
    canPlaySound: () => boolean,
  ): void {
    if (
      this.destroyRef.destroyed ||
      this.document.visibilityState !== 'visible'
    )
      return;

    const freshAlerts = this.claimAlerts(key, alerts);
    if (!freshAlerts.length) return;

    for (const alert of freshAlerts) this.showAlert(alert);
    this.calendarRefreshService.requestRefresh();
    if (canPlaySound()) {
      const type = freshAlerts.some((alert) => alert.type === 'reminder')
        ? 'reminder'
        : 'invitation';
      this.calendarAlertSoundService.playChime(type, canPlaySound);
    }
  }

  private claimAlerts(key: string, alerts: ICalendarAlert[]): ICalendarAlert[] {
    const now = Date.now();
    const stored = getCalendarAlertSetting<Record<string, number>>(key, {});
    for (const [id, seenAt] of Object.entries(stored)) {
      if (now - seenAt < seenAlertLifetimeMs) this.seenAlerts.set(id, seenAt);
    }
    for (const [id, seenAt] of this.seenAlerts) {
      if (now - seenAt >= seenAlertLifetimeMs) this.seenAlerts.delete(id);
    }

    const fresh = alerts.filter(({ id }) => {
      if (this.seenAlerts.has(id)) return false;
      this.seenAlerts.set(id, now);
      return true;
    });
    if (fresh.length)
      setCalendarAlertSetting(key, Object.fromEntries(this.seenAlerts));
    return fresh;
  }

  private showAlert(alert: ICalendarAlert): void {
    const date = alert.start ? this.formatStart(alert.start, alert.allDay) : '';
    this.messageService.add({
      severity: alert.type === 'acceptance' ? 'success' : 'info',
      summary: this.languageService.translate(alertTranslations[alert.type]),
      detail: [alert.guestName, alert.title, date].filter(Boolean).join(' · '),
      life: 9_000,
    });
  }

  private formatStart(start: string, allDay: boolean): string {
    return new Intl.DateTimeFormat(this.languageService.locale(), {
      dateStyle: 'medium',
      timeStyle: allDay ? undefined : 'short',
      timeZone: calendarTimeZone,
      hourCycle: 'h23',
    }).format(new Date(start));
  }
}
