import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  computed,
  DestroyRef,
  input,
  type OnInit,
  signal,
  type Signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  type CalendarOptions,
  type DateSelectInfo,
  type EventApi,
  type EventChangeInfo,
  type EventClickInfo,
  type EventInput,
  type EventSourceFuncInfo,
  FullCalendarComponent,
  FullCalendarModule,
} from '@fullcalendar/angular';
import { TranslocoPipe } from '@jsverse/transloco';
import { ECalendarEventType, EPatientStatus } from '@prisma-shared/enums';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { interval, map, merge } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { CalendarRefreshService } from '../../core/services/calendar-refresh.service';
import { ThemeService } from '../../core/services/theme.service';
import { UnsavedChangesService } from '../../core/services/unsaved-changes.service';
import {
  TREATMENT_COLORS,
  TREATMENT_CONTRAST_COLORS,
} from '../../shared/constants/patient-treatments';
import { MOBILE_WORKSPACE_QUERY } from '../../shared/constants/workspace-breakpoints';
import {
  calendarOptions,
  calendarUserToolbar,
  compactCalendarViewButtons,
  compactCalendarViews,
  upcomingCalendarOptions,
} from './calendar.config';
import { calendarRefreshIntervalMs } from './calendar.constants';
import {
  getCalendarDay,
  getCalendarDefaultTiming,
  getCalendarSelectionTiming,
  getCalendarTimeRangeLabel,
} from './calendar-time';
import {
  getCalendarGuestStatuses,
  getCalendarPersonName,
  type ICalendarBusyBlock,
  type ICalendarEventForm,
  type ICalendarOccurrence,
  type ICalendarOptions,
  type ICalendarPerson,
  type ICalendarTiming,
  type TCalendarItem,
  type TCalendarResponse,
  type TCalendarScope,
} from './calendar.model';
import { CalendarEventDetailsComponent } from './components/calendar-event-details/calendar-event-details.component';
import { CalendarEventFormComponent } from './components/calendar-event-form/calendar-event-form.component';
import { CalendarScopeDialogComponent } from './components/calendar-scope-dialog/calendar-scope-dialog.component';
import { CalendarApiService } from './services/calendar-api.service';

interface IEventEditor {
  initial: ICalendarEventForm;
  selectedPeople: ICalendarOptions;
  event?: ICalendarOccurrence;
  requiredGuest?: ICalendarPerson;
  scope?: TCalendarScope;
}

type TScopePrompt = { event: ICalendarOccurrence } & (
  { action: 'edit' | 'delete' } | { action: 'move'; timing: ICalendarTiming }
);

const emptyDirectory: ICalendarOptions = { patients: [], guests: [] };

@Component({
  selector: 'app-calendar-page',
  imports: [
    FullCalendarModule,
    FormsModule,
    TranslocoPipe,
    ButtonModule,
    SelectModule,
    CalendarEventFormComponent,
    CalendarEventDetailsComponent,
    CalendarScopeDialogComponent,
  ],
  providers: [CalendarApiService, UnsavedChangesService],
  templateUrl: './calendar.page.html',
  styleUrl: './calendar.page.css',
  host: {
    '[class.patient-calendar]': 'patient() !== null',
    '[class.upcoming-calendar]': 'upcomingList()',
  },
})
export class CalendarPage implements OnInit {
  // Calendar and event loading.
  readonly patient = input<
    (ICalendarPerson & { status: EPatientStatus }) | null
  >(null);
  readonly upcomingList = input(false);
  protected readonly compactToolbar: Signal<boolean>;
  protected readonly showCalendarPicker = computed(
    () => !this.patient() && !this.upcomingList(),
  );
  protected readonly selectedCalendarUserId = signal('');
  protected readonly calendarUsers = signal<ICalendarPerson[]>([]);
  protected readonly loadingCalendarUsers = signal(false);
  protected readonly calendarUsersLoadFailed = signal(false);
  protected readonly calendarUserOptions = computed(() => [
    { id: '', label: this.languageService.translate('calendar.myCalendar') },
    ...this.calendarUsers().map((person) => ({
      id: person.id,
      label: getCalendarPersonName(person),
    })),
  ]);
  protected readonly eventsLoadFailed = signal(false);
  protected readonly pageError = signal<string | null>(null);
  protected readonly selectedEvent = signal<ICalendarOccurrence | null>(null);
  protected readonly editor = signal<IEventEditor | null>(null);
  protected readonly scopePrompt = signal<TScopePrompt | null>(null);
  protected readonly saving = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly directory = signal(emptyDirectory);
  protected readonly loadingDirectory = signal(false);
  protected readonly directoryLoadFailed = signal(false);
  protected readonly options = computed(() => this.getCalendarOptions());
  private readonly selectedCalendarUser = computed(() =>
    this.calendarUsers().find(({ id }) => id === this.selectedCalendarUserId()),
  );
  protected readonly canCreateEvent = computed(
    () =>
      (!this.selectedCalendarUserId() || !!this.selectedCalendarUser()) &&
      !this.saving() &&
      this.patient()?.status !== EPatientStatus.deactivated,
  );
  private readonly calendar = viewChild(FullCalendarComponent);
  private readonly baseOptions: CalendarOptions;
  private eventsRequestId = 0;
  // Event dialogs and participant directory.
  private readonly eventForm = viewChild(CalendarEventFormComponent);

  constructor(
    private readonly calendarApiService: CalendarApiService,
    private readonly languageService: LanguageService,
    protected readonly themeService: ThemeService,
    breakpointObserver: BreakpointObserver,
    private readonly unsavedChangesService: UnsavedChangesService,
    private readonly calendarRefreshService: CalendarRefreshService,
    private readonly destroyRef: DestroyRef,
  ) {
    this.compactToolbar = toSignal(
      breakpointObserver
        .observe(MOBILE_WORKSPACE_QUERY)
        .pipe(map(({ matches }) => matches)),
      { initialValue: breakpointObserver.isMatched(MOBILE_WORKSPACE_QUERY) },
    );
    this.baseOptions = this.createCalendarOptions();
  }

  ngOnInit(): void {
    if (this.showCalendarPicker()) void this.loadCalendarUsers();

    merge(
      this.calendarRefreshService.refreshRequested$,
      interval(calendarRefreshIntervalMs),
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.reloadEvents());
  }

  canLeave(): boolean | Promise<boolean> {
    return this.unsavedChangesService.canLeave(
      this.eventForm()?.hasUnsavedChanges ?? false,
      this.saving(),
    );
  }

  protected createEvent(): void {
    if (!this.canCreateEvent()) return;
    const date = this.calendar()?.getApi().getDate() ?? new Date();
    this.openEditor(getCalendarDefaultTiming(date));
  }

  protected async loadCalendarUsers(): Promise<void> {
    if (this.loadingCalendarUsers()) return;

    this.loadingCalendarUsers.set(true);
    this.calendarUsersLoadFailed.set(false);
    try {
      this.calendarUsers.set(await this.calendarApiService.getCalendarUsers());
    } catch {
      this.calendarUsersLoadFailed.set(true);
    } finally {
      this.loadingCalendarUsers.set(false);
    }
  }

  protected setCalendarUser(userId: string): void {
    if (this.saving() || this.selectedCalendarUserId() === userId) return;

    this.selectedCalendarUserId.set(userId);
    this.closeDialogs();
    this.pageError.set(null);
    const calendar = this.calendar()?.getApi();
    calendar?.batchRendering(() => {
      calendar.getEvents().forEach((event) => event.remove());
      calendar.refetchEvents();
    });
  }

  protected async loadDirectory(): Promise<void> {
    if (this.loadingDirectory()) return;
    this.loadingDirectory.set(true);
    this.directoryLoadFailed.set(false);
    try {
      this.directory.set(await this.calendarApiService.getOptions());
    } catch {
      this.directoryLoadFailed.set(true);
    } finally {
      this.loadingDirectory.set(false);
    }
  }

  protected isRecurring(event: ICalendarOccurrence): boolean {
    return event.repeat !== 'none' || event.seriesId !== null;
  }

  protected closeDialogs(): void {
    this.editor.set(null);
    this.selectedEvent.set(null);
    this.scopePrompt.set(null);
    this.actionError.set(null);
    this.calendar()?.getApi().unselect();
  }

  protected closeScope(): void {
    this.scopePrompt.set(null);
    this.actionError.set(null);
  }

  protected editEvent(event: ICalendarOccurrence): void {
    if (!event.editable) return;

    this.actionError.set(null);
    if (this.isRecurring(event)) {
      this.scopePrompt.set({ action: 'edit', event });
      return;
    }
    this.openEditor(event, event, 'series');
  }

  protected deleteEvent(event: ICalendarOccurrence): void {
    if (!event.editable) return;

    this.actionError.set(null);
    this.scopePrompt.set({ action: 'delete', event });
  }

  protected async applyScope(scope: TCalendarScope): Promise<void> {
    const prompt = this.scopePrompt();
    if (!prompt) return;

    switch (prompt.action) {
      case 'edit':
        await this.openScopedEditor(prompt.event, scope);
        return;
      case 'delete':
        await this.saveCalendarChange(() =>
          this.calendarApiService.deleteEvent(prompt.event, scope),
        );
        return;
      case 'move':
        await this.saveCalendarChange(() =>
          this.calendarApiService.updateTiming(
            prompt.event,
            scope,
            prompt.timing,
          ),
        );
    }
  }

  protected async submitEvent(payload: ICalendarEventForm): Promise<void> {
    const editor = this.editor();
    if (editor?.event && editor.scope) {
      const { event, scope } = editor;
      await this.saveCalendarChange(() =>
        this.calendarApiService.updateEvent(event, scope, payload),
      );
      return;
    }
    if (!editor) return;

    const event = this.getNewEventPayload(payload, editor.requiredGuest);
    await this.saveCalendarChange(() =>
      this.calendarApiService.createEvent(event),
    );
  }

  protected async respondToEvent(
    event: ICalendarOccurrence,
    status: Exclude<TCalendarResponse, 'pending'>,
  ): Promise<void> {
    await this.saveCalendarChange(() =>
      this.calendarApiService.updateGuestResponse(event, status),
    );
  }

  protected reloadEvents(): void {
    this.calendar()?.getApi().refetchEvents();
  }

  private createCalendarOptions(): CalendarOptions {
    return {
      ...calendarOptions,
      initialView: this.compactToolbar() ? 'timeGridDay' : 'timeGridWeek',
      events: (range: EventSourceFuncInfo) => this.getEvents(range),
      selectAllow: () => this.canCreateEvent(),
      eventAllow: (_, event) =>
        !this.saving() && !!(event && this.getOccurrence(event)?.editable),
      select: (info) => this.selectRange(info),
      dateClick: (info) => this.selectDate(info.date, info.allDay),
      eventClick: (info) => this.selectEvent(info),
      eventInnerClass: ({ event, view }) =>
        view.type.startsWith('timeGrid') &&
        !event.allDay &&
        event.extendedProps['guestStatuses']?.length
          ? 'calendar-timed-event-status-area'
          : '',
      eventDrop: (info) => void this.moveEvent(info),
      eventResize: (info) => void this.moveEvent(info),
    };
  }

  private getCalendarOptions(): CalendarOptions {
    const options = {
      ...this.baseOptions,
      locale: this.languageService.language(),
    };
    if (this.upcomingList()) {
      return {
        ...options,
        ...upcomingCalendarOptions,
        noEventsText: this.languageService.translate(
          'calendar.noUpcomingEvents',
        ),
      };
    }

    return {
      ...options,
      headerToolbar: this.showCalendarPicker()
        ? calendarUserToolbar
        : options.headerToolbar,
      buttons: this.compactToolbar() ? this.getCompactViewButtons() : {},
      views: this.compactToolbar() ? compactCalendarViews : {},
    };
  }

  private getCompactViewButtons(): CalendarOptions['buttons'] {
    return Object.fromEntries(
      Object.entries(compactCalendarViewButtons).map(
        ([view, { text, label }]) => [
          view,
          { text, hint: this.languageService.translate(label) },
        ],
      ),
    );
  }

  private async getEvents({
    start,
    end,
  }: EventSourceFuncInfo): Promise<EventInput[]> {
    const requestId = ++this.eventsRequestId;
    this.eventsLoadFailed.set(false);
    try {
      const userId = this.selectedCalendarUserId();
      const events = userId
        ? await this.calendarApiService.getUserOccurrences(userId, start, end)
        : await this.calendarApiService.getOccurrences(
            start,
            end,
            this.patient()?.id,
          );
      if (requestId !== this.eventsRequestId) return [];
      const now = Date.now();
      const visibleEvents = this.upcomingList()
        ? events.filter((event) => Date.parse(event.end) > now)
        : events;
      return visibleEvents.map((event) => this.getEventInput(event));
    } catch {
      if (requestId === this.eventsRequestId) this.eventsLoadFailed.set(true);
      return [];
    }
  }

  private getNewEventPayload(
    payload: ICalendarEventForm,
    requiredGuest?: ICalendarPerson,
  ): ICalendarEventForm {
    const patient = this.patient();
    return {
      ...payload,
      patientIds: patient ? [patient.id] : payload.patientIds,
      guestIds: requiredGuest
        ? [...new Set([requiredGuest.id, ...payload.guestIds])]
        : payload.guestIds,
    };
  }

  private getEventInput(event: TCalendarItem): EventInput {
    if ('busy' in event) return this.getBusyEventInput(event);

    const treatment =
      event.eventType === ECalendarEventType.therapy ? event.treatment : null;
    const color = treatment
      ? TREATMENT_COLORS[treatment]
      : 'var(--fc-pulse-event)';
    const contrastColor = treatment
      ? TREATMENT_CONTRAST_COLORS[treatment]
      : 'var(--fc-pulse-event-contrast)';
    const { guests } = event;
    const declined =
      guests.length > 0 && guests.every(({ status }) => status === 'declined');
    const pending = !this.patient() && event.response === 'pending';
    const pendingClass = pending ? 'calendar-event-action-required' : '';

    return {
      id: event.id + ':' + event.index,
      title: event.title,
      start: event.allDay ? getCalendarDay(event.start) : event.start,
      end: event.allDay ? getCalendarDay(event.end) : event.end,
      allDay: event.allDay,
      editable: event.editable,
      color: pending
        ? `color-mix(in srgb, ${color} 45%, var(--fc-pulse-background))`
        : color,
      contrastColor: pending ? 'var(--fc-pulse-foreground)' : contrastColor,
      className: declined ? 'calendar-event-declined' : pendingClass,
      extendedProps: {
        occurrence: event,
        actionRequired: pending,
        guestStatuses: getCalendarGuestStatuses(event),
      },
    };
  }

  private getBusyEventInput(event: ICalendarBusyBlock): EventInput {
    return {
      title: this.languageService.translate('calendar.busy'),
      start: event.allDay ? getCalendarDay(event.start) : event.start,
      end: event.allDay ? getCalendarDay(event.end) : event.end,
      allDay: event.allDay,
      editable: false,
      display: 'block',
      color: 'var(--p-zinc-500, #71717a)',
      contrastColor: '#fff',
      className: 'calendar-event-busy',
      extendedProps: {
        busyTime: getCalendarTimeRangeLabel(
          event,
          this.languageService.language(),
        ),
      },
    };
  }

  private selectRange(info: DateSelectInfo): void {
    if (this.editor() || !this.canCreateEvent()) return;
    this.openEditor(
      getCalendarSelectionTiming(info.start, info.allDay, info.end),
    );
  }

  private selectDate(date: Date, allDay: boolean): void {
    if (this.editor() || !this.canCreateEvent()) return;
    this.openEditor(getCalendarSelectionTiming(date, allDay));
  }

  private selectEvent({ event }: EventClickInfo): void {
    const occurrence = this.getOccurrence(event);
    if (!occurrence || this.saving()) return;
    this.actionError.set(null);
    this.selectedEvent.set(occurrence);
  }

  private async moveEvent({
    event,
    oldEvent,
    revert,
  }: EventChangeInfo): Promise<void> {
    const occurrence = this.getOccurrence(oldEvent);
    const start = event.start?.toISOString();
    const end = event.end?.toISOString();
    const allDay = event.allDay;
    revert();
    if (!occurrence?.editable || !start || !end || this.saving()) return;

    const timing = { start, end, allDay };
    if (this.isRecurring(occurrence)) {
      this.actionError.set(null);
      this.scopePrompt.set({ event: occurrence, timing, action: 'move' });
      return;
    }
    await this.saveCalendarChange(
      () => this.calendarApiService.updateTiming(occurrence, 'series', timing),
      true,
    );
  }

  private getOccurrence(event: EventApi): ICalendarOccurrence | undefined {
    return event.extendedProps['occurrence'] as ICalendarOccurrence | undefined;
  }

  private async openScopedEditor(
    event: ICalendarOccurrence,
    scope: TCalendarScope,
  ): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.actionError.set(null);
    try {
      const source =
        scope === 'series'
          ? await this.calendarApiService.getSeries(event)
          : event;
      this.closeScope();
      this.openEditor(source, source, scope);
    } catch {
      this.actionError.set('calendar.eventLoadFailed');
    } finally {
      this.saving.set(false);
    }
  }

  private openEditor(
    { start, end, allDay }: ICalendarTiming,
    event?: ICalendarOccurrence,
    scope?: TCalendarScope,
  ): void {
    const patient = this.patient();
    const patients = event?.patients ?? (patient ? [patient] : []);
    const guests = event?.guests.map(({ person }) => person) ?? [];
    this.actionError.set(null);
    this.editor.set({
      event,
      scope,
      requiredGuest: event ? undefined : this.selectedCalendarUser(),
      selectedPeople: { patients, guests },
      initial: {
        start,
        end,
        allDay,
        title: event?.title ?? '',
        description: event?.description ?? '',
        isPrivate: event?.isPrivate ?? false,
        eventType:
          event?.eventType ??
          (this.patient()
            ? ECalendarEventType.therapy
            : ECalendarEventType.meeting),
        treatment: event?.treatment ?? null,
        place: event?.place ?? null,
        reminderOffsets: event?.reminderOffsets ?? [],
        repeat: scope === 'occurrence' ? 'none' : (event?.repeat ?? 'none'),
        patientIds: patients.map(({ id }) => id),
        guestIds: guests.map(({ id }) => id),
      },
    });
    this.directory.set(emptyDirectory);
    void this.loadDirectory();
  }

  private async saveCalendarChange(
    change: () => Promise<void>,
    showPageError = false,
  ): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.actionError.set(null);
    this.pageError.set(null);
    try {
      await change();
      this.closeDialogs();
      this.reloadEvents();
    } catch {
      const error = showPageError ? this.pageError : this.actionError;
      error.set('calendar.saveFailed');
    } finally {
      this.saving.set(false);
    }
  }
}
