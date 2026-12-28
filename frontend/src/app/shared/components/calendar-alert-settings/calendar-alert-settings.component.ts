import { DatePipe } from '@angular/common';
import {
  Component,
  effect,
  HostListener,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { PopoverModule } from 'primeng/popover';
import { CalendarAlertSoundService } from './calendar-alert-sound.service';
import {
  defaultSoundPreferences,
  getCalendarAlertSetting,
  getCalendarAlertStorageKey,
  type ICalendarSoundPreferences,
  setCalendarAlertSetting,
} from './calendar-alert-storage';
import { CalendarBrowserAlertService } from './calendar-browser-alert.service';

const minuteMs = 60_000;
const soundMuteOptions = [
  { label: 'calendar.muteFifteenMinutes', duration: 15 * minuteMs },
  { label: 'calendar.muteOneHour', duration: 60 * minuteMs },
  { label: 'calendar.muteOneDay', duration: 24 * 60 * minuteMs },
];

@Component({
  selector: 'app-calendar-alert-settings',
  imports: [DatePipe, TranslocoPipe, ButtonModule, PopoverModule],
  providers: [CalendarAlertSoundService, CalendarBrowserAlertService],
  templateUrl: './calendar-alert-settings.component.html',
  styleUrl: './calendar-alert-settings.component.css',
})
export class CalendarAlertSettingsComponent implements OnInit {
  readonly userId = input.required<string>();

  // Sound preferences for this browser.
  protected readonly muteOptions = soundMuteOptions;
  protected readonly preferences = signal(defaultSoundPreferences);
  protected readonly soundUnavailable = signal(false);
  protected readonly muted = signal(false);
  private storageKey = '';

  constructor(
    private readonly calendarBrowserAlertService: CalendarBrowserAlertService,
    private readonly calendarAlertSoundService: CalendarAlertSoundService,
  ) {
    this.watchMuteExpiry();
  }

  ngOnInit(): void {
    this.storageKey = getCalendarAlertStorageKey(this.userId(), 'sound');
    this.preferences.set(
      getCalendarAlertSetting(this.storageKey, defaultSoundPreferences),
    );
    this.calendarBrowserAlertService.watchAlerts(this.userId(), () => {
      const preferences = this.preferences();
      return preferences.enabled && preferences.mutedUntil <= Date.now();
    });
  }

  @HostListener('window:storage', ['$event'])
  protected syncSoundPreferences(event: StorageEvent): void {
    if (event.key === this.storageKey || event.key === null) {
      this.preferences.set(
        getCalendarAlertSetting(this.storageKey, defaultSoundPreferences),
      );
    }
  }

  @HostListener('document:click')
  @HostListener('document:keydown')
  protected unlockSound(): void {
    if (this.preferences().enabled)
      void this.calendarAlertSoundService.enableSound();
  }

  protected async enableSound(): Promise<void> {
    const enabled = await this.calendarAlertSoundService.enableSound();
    this.soundUnavailable.set(!enabled);
    if (!enabled) return;
    this.setSoundPreferences({ enabled: true, mutedUntil: 0 });
    this.calendarAlertSoundService.playChime();
  }

  protected disableSound(): void {
    this.setSoundPreferences({ enabled: false, mutedUntil: 0 });
  }

  protected muteSound(duration: number): void {
    this.setSoundPreferences({
      enabled: true,
      mutedUntil: Date.now() + duration,
    });
  }

  protected unmuteSound(): void {
    this.setSoundPreferences({ enabled: true, mutedUntil: 0 });
  }

  private watchMuteExpiry(): void {
    effect((onCleanup) => {
      const remaining = this.preferences().mutedUntil - Date.now();
      this.muted.set(remaining > 0);
      if (remaining <= 0) return;

      const timeout = setTimeout(() => this.muted.set(false), remaining);
      onCleanup(() => clearTimeout(timeout));
    });
  }

  private setSoundPreferences(preferences: ICalendarSoundPreferences): void {
    this.preferences.set(preferences);
    setCalendarAlertSetting(this.storageKey, preferences);
  }
}
