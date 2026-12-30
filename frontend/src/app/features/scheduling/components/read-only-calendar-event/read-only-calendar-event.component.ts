import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { DialogModule } from 'primeng/dialog';
import { getCalendarTimeRangeLabel } from '../../calendar-time';
import type {
  TCalendarItem,
  TWorkloadItem,
} from '@scheduling/calendar.contract';
import { CalendarEventDetailsComponent } from '../calendar-event-details/calendar-event-details.component';

@Component({
  selector: 'app-read-only-calendar-event',
  imports: [CalendarEventDetailsComponent, DialogModule, TranslocoPipe],
  templateUrl: './read-only-calendar-event.component.html',
})
export class ReadOnlyCalendarEventComponent {
  // Booking and dialog action.
  readonly event = input.required<TCalendarItem | TWorkloadItem>();
  readonly locale = input.required<string>();
  readonly closed = output<void>();

  // Timing remains visible for private bookings.
  protected readonly timeLabel = computed(() =>
    getCalendarTimeRangeLabel(this.event(), this.locale()),
  );
}
