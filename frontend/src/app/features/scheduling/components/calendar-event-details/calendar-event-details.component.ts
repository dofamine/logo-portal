import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { LanguageService } from '../../../../core/i18n/language.service';
import { TREATMENT_LABELS } from '../../../../shared/constants/patient-treatments';
import { getCalendarDay, getCalendarLastDay } from '../../calendar-time';
import { calendarDatePipeTimeZone } from '../../calendar.constants';
import {
  calendarGuestStatusDisplay,
  calendarReminderOptions,
  getCalendarPersonName,
  type ICalendarOccurrence,
  type TCalendarResponse,
} from '../../calendar.model';

@Component({
  selector: 'app-calendar-event-details',
  imports: [DatePipe, TranslocoPipe, ButtonModule, DialogModule],
  templateUrl: './calendar-event-details.component.html',
  styleUrls: [
    '../../event-details.css',
    './calendar-event-details.component.css',
  ],
})
export class CalendarEventDetailsComponent {
  // Event details and available actions.
  readonly event = input.required<ICalendarOccurrence>();
  readonly patientCalendar = input(false);
  readonly readOnly = input(false);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly closed = output<void>();
  readonly edited = output<void>();
  readonly deleted = output<void>();
  readonly responded = output<Exclude<TCalendarResponse, 'pending'>>();
  protected readonly end = computed(() => {
    const { end, allDay } = this.event();
    return allDay ? getCalendarLastDay(end) : end;
  });
  protected readonly showEnd = computed(() => {
    const { start, allDay } = this.event();
    return !allDay || getCalendarDay(start) !== getCalendarDay(this.end());
  });
  protected readonly timeZone = calendarDatePipeTimeZone;
  protected readonly guestStatusDisplay = calendarGuestStatusDisplay;
  protected readonly reminders = computed(() =>
    calendarReminderOptions.filter(({ value }) =>
      this.event().reminderOffsets.includes(value),
    ),
  );
  protected readonly treatmentLabels = TREATMENT_LABELS;
  protected readonly personName = getCalendarPersonName;

  constructor(protected readonly languageService: LanguageService) {}
}
