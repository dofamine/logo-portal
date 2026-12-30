import { DatePipe, DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  Inject,
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  catchError,
  map,
  merge,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';
import type { TCalendarItem } from '@scheduling/calendar.contract';
import { LanguageService } from '../../../../core/i18n/language.service';
import { CalendarRefreshService } from '../../../../core/services/calendar-refresh.service';
import { CalendarApiService } from '../../../../features/scheduling/calendar-api.service';
import { getCalendarEventColors } from '../../../../features/scheduling/calendar-event-colors';
import { getVisibleCalendarRefreshes } from '../../../../features/scheduling/calendar-refresh';
import { getCalendarTimeRangeLabel } from '../../../../features/scheduling/calendar-time';
import { calendarDatePipeTimeZone } from '../../../../features/scheduling/calendar.constants';
import {
  getCalendarItemKey,
  getMatchingCalendarEvent,
} from '../../../../features/scheduling/calendar.model';
import { ReadOnlyCalendarEventComponent } from '../../../../features/scheduling/components/read-only-calendar-event/read-only-calendar-event.component';
import {
  getAgendaDays,
  getAgendaRange,
  type IAgendaDay,
} from './calendar-agenda.model';

@Component({
  selector: 'app-calendar-agenda',
  imports: [
    DatePipe,
    RouterLink,
    TranslocoPipe,
    ReadOnlyCalendarEventComponent,
  ],
  providers: [CalendarApiService],
  templateUrl: './calendar-agenda.component.html',
  styleUrl: './calendar-agenda.component.css',
})
export class CalendarAgendaComponent implements OnInit {
  // Agenda request and selected booking.
  protected readonly days = signal<IAgendaDay[]>([]);
  protected readonly loadingAgenda = signal(true);
  protected readonly agendaLoadFailed = signal(false);
  protected readonly selectedEvent = signal<TCalendarItem | null>(null);
  // Timing and event labels.
  protected readonly locale = computed(() => this.languageService.locale());
  protected readonly timeZone = calendarDatePipeTimeZone;
  protected readonly eventColors = getCalendarEventColors;
  protected readonly eventKey = getCalendarItemKey;
  private readonly refreshAgenda = new Subject<void>();

  constructor(
    private readonly calendarApiService: CalendarApiService,
    private readonly calendarRefreshService: CalendarRefreshService,
    private readonly languageService: LanguageService,
    private readonly destroyRef: DestroyRef,
    @Inject(DOCUMENT) private readonly document: Document,
  ) {}

  ngOnInit(): void {
    merge(
      getVisibleCalendarRefreshes(this.document),
      this.calendarRefreshService.refreshRequested$,
      this.refreshAgenda,
    )
      .pipe(
        startWith(undefined),
        switchMap(() => this.getAgenda()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((days) => this.updateAgenda(days));
  }

  protected retryAgenda(): void {
    this.loadingAgenda.set(true);
    this.refreshAgenda.next();
  }

  protected getEventTimeLabel(item: TCalendarItem): string {
    return getCalendarTimeRangeLabel(item, this.locale());
  }

  private getAgenda(): Observable<IAgendaDay[] | null> {
    const { start, end } = getAgendaRange(Date.now());
    return this.calendarApiService.getOccurrences(start, end).pipe(
      map((items) => getAgendaDays(start, items)),
      catchError(() => of(null)),
    );
  }

  private updateAgenda(days: IAgendaDay[] | null): void {
    this.loadingAgenda.set(false);
    this.agendaLoadFailed.set(days === null);
    this.days.set(days ?? []);
    const selected = this.selectedEvent();
    if (!selected) return;

    this.selectedEvent.set(
      getMatchingCalendarEvent(
        days?.flatMap((day) => day.events) ?? [],
        selected,
      ),
    );
  }
}
