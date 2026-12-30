import {
  Component,
  computed,
  DestroyRef,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import {
  catchError,
  merge,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { CalendarRefreshService } from '../../core/services/calendar-refresh.service';
import { ThemeService } from '../../core/services/theme.service';
import {
  calendarRefreshIntervalMs,
  calendarWeekStartsOn,
} from '../calendar/calendar.constants';
import {
  getCalendarInstant,
  getCalendarPickerDate,
  getCalendarTimeRangeLabel,
} from '../calendar/calendar-time';
import { CalendarEventDetailsComponent } from '../calendar/components/calendar-event-details/calendar-event-details.component';
import { WorkloadEventCardComponent } from './components/workload-event-card/workload-event-card.component';
import { WorkloadApiService } from './workload-api.service';
import {
  getWorkloadColumns,
  getWorkloadEventKey,
  getWorkloadTimePosition,
  getWorkloadWindow,
  workloadHours,
} from './workload-grid';
import type { TWorkloadItem } from './workload.model';

@Component({
  selector: 'app-workload-page',
  imports: [
    FormsModule,
    TranslocoPipe,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    CalendarEventDetailsComponent,
    WorkloadEventCardComponent,
  ],
  providers: [WorkloadApiService],
  templateUrl: './workload.page.html',
  styleUrl: './workload.page.css',
})
export class WorkloadPage implements OnInit {
  // Date, bookings, and selection.
  protected readonly selectedDate = signal(
    getCalendarPickerDate(new Date().toISOString()),
  );
  protected readonly selectedEvent = signal<TWorkloadItem | null>(null);
  protected readonly loadingWorkload = signal(true);
  protected readonly workloadLoadFailed = signal(false);
  // Grid layout and labels.
  protected readonly weekStartsOn = calendarWeekStartsOn;
  protected readonly hours = workloadHours;
  protected readonly eventKey = getWorkloadEventKey;
  protected readonly currentTimePosition = computed(() =>
    this.getCurrentTimePosition(),
  );
  protected readonly locale = computed(() => this.languageService.language());
  protected readonly showAllDay = computed(() =>
    this.columns().some(({ allDay }) => allDay.length),
  );
  protected readonly gridColumns = computed(() =>
    this.columns()
      .map(({ lanes }) => `minmax(${9 * lanes}rem, 1fr)`)
      .join(' '),
  );
  private readonly items = signal<TWorkloadItem[]>([]);
  private readonly currentTime = signal(Date.now());
  private readonly refreshWorkload = new Subject<void>();
  private readonly dayStart = computed(() =>
    getCalendarInstant(this.selectedDate()),
  );
  protected readonly columns = computed(() =>
    getWorkloadColumns(this.items(), this.dayStart()),
  );
  private readonly timeWindow = computed(() =>
    getWorkloadWindow(this.dayStart()),
  );

  constructor(
    private readonly workloadApiService: WorkloadApiService,
    private readonly calendarRefreshService: CalendarRefreshService,
    private readonly languageService: LanguageService,
    protected readonly themeService: ThemeService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    const delay =
      calendarRefreshIntervalMs - (Date.now() % calendarRefreshIntervalMs);
    const minute = timer(delay, calendarRefreshIntervalMs).pipe(
      tap(() => this.currentTime.set(Date.now())),
    );

    merge(
      minute,
      this.refreshWorkload,
      this.calendarRefreshService.refreshRequested$,
    )
      .pipe(
        startWith(undefined),
        switchMap(() => this.getWorkloadOccurrences()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((items) => this.updateWorkload(items));
  }

  protected setDate(date: Date | null): void {
    if (
      !date ||
      getCalendarInstant(date).getTime() === this.dayStart().getTime()
    )
      return;
    this.selectedDate.set(date);
    this.selectedEvent.set(null);
    this.items.set([]);
    this.loadingWorkload.set(true);
    this.refreshWorkload.next();
  }

  protected navigateDay(offset: number): void {
    const date = new Date(this.selectedDate());
    date.setDate(date.getDate() + offset);
    this.setDate(date);
  }

  protected selectToday(): void {
    const now = new Date();
    this.currentTime.set(now.getTime());
    this.setDate(getCalendarPickerDate(now.toISOString()));
  }

  protected getTimePosition(time: number): number {
    const { start, end } = this.timeWindow();
    return getWorkloadTimePosition(time, start, end);
  }

  protected getEventTimeLabel(item: TWorkloadItem): string {
    return getCalendarTimeRangeLabel(item, this.locale());
  }

  private getCurrentTimePosition(): number | null {
    const time =
      Math.floor(this.currentTime() / calendarRefreshIntervalMs) *
      calendarRefreshIntervalMs;
    const { start, end } = this.timeWindow();
    return time >= start && time < end ? this.getTimePosition(time) : null;
  }

  private getWorkloadOccurrences(): Observable<TWorkloadItem[]> {
    const end = getCalendarInstant(this.selectedDate(), null, true);
    return this.workloadApiService
      .getWorkloadOccurrences(this.dayStart(), end)
      .pipe(
        tap(() => this.workloadLoadFailed.set(false)),
        catchError(() => {
          this.workloadLoadFailed.set(true);
          return of([]);
        }),
      );
  }

  private updateWorkload(items: TWorkloadItem[]): void {
    this.items.set(items);
    this.loadingWorkload.set(false);
    const selected = this.selectedEvent();
    if (!selected) return;

    const event = items.find((item) => {
      if ('busy' in selected) {
        return (
          'busy' in item &&
          item.place === selected.place &&
          item.start === selected.start &&
          item.end === selected.end
        );
      }
      return (
        !('busy' in item) &&
        item.id === selected.id &&
        item.index === selected.index
      );
    });
    this.selectedEvent.set(event ?? null);
  }
}
