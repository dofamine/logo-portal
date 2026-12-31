import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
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
import { WorkloadGridComponent } from './components/workload-grid/workload-grid.component';
import { CalendarApiService } from '../../features/scheduling/calendar-api.service';
import { getMatchingCalendarEvent } from '../../features/scheduling/calendar.model';
import { getVisibleCalendarRefreshes } from '../../features/scheduling/calendar-refresh';
import type { TWorkloadItem } from './workload.model';

@Component({
  selector: 'app-workload-page',
  imports: [
    FormsModule,
    TranslocoPipe,
    ButtonModule,
    DatePickerModule,
    ReadOnlyCalendarEventComponent,
    WorkloadGridComponent,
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
  protected readonly locale = computed(() => this.languageService.language());
  protected readonly items = signal<TWorkloadItem[]>([]);
  protected readonly currentTime = signal(Date.now());
  protected readonly dayStart = computed(() =>
    getCalendarInstant(this.selectedDate()),
  );

  // Schedule layout and refresh.
  private initialScrollPending = true;
  private readonly workloadGrid = viewChild.required(WorkloadGridComponent);
  private readonly refreshWorkload = new Subject<void>();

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
          this.dayStart() === day
            ? this.workloadGrid().getCurrentHourScrollTop()
            : null,
        write: (top) => {
          if (top !== null) this.workloadGrid().setScrollTop(top);
        },
      },
      { injector: this.injector },
    );
  }
}
