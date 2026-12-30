import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  Inject,
  Injector,
  type OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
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
} from '../../features/scheduling/calendar.constants';
import {
  getCalendarInstant,
  getCalendarPickerDate,
} from '../../features/scheduling/calendar-time';
import { ReadOnlyCalendarEventComponent } from '../../features/scheduling/components/read-only-calendar-event/read-only-calendar-event.component';
import { WorkloadEventCardComponent } from './components/workload-event-card/workload-event-card.component';
import { CalendarApiService } from '../../features/scheduling/calendar-api.service';
import {
  getCalendarItemKey,
  getMatchingCalendarEvent,
} from '../../features/scheduling/calendar.model';
import { getVisibleCalendarRefreshes } from '../../features/scheduling/calendar-refresh';
import {
  getWorkloadColumns,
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
    ReadOnlyCalendarEventComponent,
    WorkloadEventCardComponent,
  ],
  providers: [CalendarApiService],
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
  protected readonly weekStartsOn = calendarWeekStartsOn;
  protected readonly hours = workloadHours;
  protected readonly eventKey = getCalendarItemKey;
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
  private initialScrollPending = true;
  // Grid layout and labels.
  private readonly gridScroll =
    viewChild.required<ElementRef<HTMLElement>>('gridScroll');
  private readonly scheduleHeader =
    viewChild.required<ElementRef<HTMLElement>>('scheduleHeader');
  private readonly timedGrid =
    viewChild.required<ElementRef<HTMLElement>>('timedGrid');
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
    private readonly calendarApiService: CalendarApiService,
    private readonly calendarRefreshService: CalendarRefreshService,
    private readonly languageService: LanguageService,
    protected readonly themeService: ThemeService,
    private readonly destroyRef: DestroyRef,
    private readonly injector: Injector,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {}

  ngOnInit(): void {
    const delay =
      calendarRefreshIntervalMs - (Date.now() % calendarRefreshIntervalMs);
    timer(delay, calendarRefreshIntervalMs)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.currentTime.set(Date.now()));

    merge(
      getVisibleCalendarRefreshes(this.document),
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
    this.initialScrollPending = false;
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

  private getCurrentTimePosition(): number | null {
    const time =
      Math.floor(this.currentTime() / calendarRefreshIntervalMs) *
      calendarRefreshIntervalMs;
    const { start, end } = this.timeWindow();
    return time >= start && time < end ? this.getTimePosition(time) : null;
  }

  private getWorkloadOccurrences(): Observable<TWorkloadItem[]> {
    const end = getCalendarInstant(this.selectedDate(), null, true);
    return this.calendarApiService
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
    this.scheduleInitialScroll();
    const selected = this.selectedEvent();
    if (!selected) return;

    this.selectedEvent.set(getMatchingCalendarEvent(items, selected));
  }

  private scheduleInitialScroll(): void {
    if (!this.initialScrollPending) return;
    this.initialScrollPending = false;
    const day = this.dayStart();

    afterNextRender(
      {
        earlyRead: () =>
          this.dayStart() === day ? this.getCurrentHourScrollTop() : null,
        write: (top) => {
          if (top !== null) this.gridScroll().nativeElement.scrollTop = top;
        },
      },
      { injector: this.injector },
    );
  }

  private getCurrentHourScrollTop(): number | null {
    const now = Date.now();
    const { start, end } = this.timeWindow();
    if (now < start || now >= end) return null;

    const timedGrid = this.timedGrid().nativeElement;
    const header = this.scheduleHeader().nativeElement;
    const hourCount = this.hours.length - 1;
    const hour = Math.floor((now - start) / ((end - start) / hourCount));

    return (
      timedGrid.offsetTop -
      header.offsetHeight +
      (timedGrid.clientHeight * hour) / hourCount
    );
  }
}
