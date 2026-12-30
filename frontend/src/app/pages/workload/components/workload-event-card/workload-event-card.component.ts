import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { getCalendarEventColors } from '../../../calendar/calendar-event-colors';
import { getCalendarTimeRangeLabel } from '../../../calendar/calendar-time';
import { getCalendarPersonName } from '../../../calendar/calendar.model';
import type { TWorkloadItem } from '../../workload.model';

@Component({
  selector: 'app-workload-event-card',
  imports: [TranslocoPipe],
  templateUrl: './workload-event-card.component.html',
  styleUrl: './workload-event-card.component.css',
})
export class WorkloadEventCardComponent {
  // Booking and action.
  readonly item = input.required<TWorkloadItem>();
  readonly locale = input.required<string>();
  readonly opened = output<void>();

  // Card display.
  protected readonly event = computed(() => {
    const item = this.item();
    return 'busy' in item ? null : item;
  });
  protected readonly timeLabel = computed(() =>
    getCalendarTimeRangeLabel(this.item(), this.locale()),
  );
  protected readonly colors = computed(() =>
    getCalendarEventColors(this.item(), this.event()?.response === 'pending'),
  );
  protected readonly therapists = computed(() => this.getTherapistNames());
  protected readonly patients = computed(
    () => this.event()?.patients.map(getCalendarPersonName).join(', ') ?? '',
  );
  protected readonly declined = computed(() => {
    const guests = this.event()?.guests ?? [];
    return (
      guests.length > 0 && guests.every(({ status }) => status === 'declined')
    );
  });

  private getTherapistNames(): string {
    const event = this.event();
    if (!event) return '';
    const guests = event.guests
      .map(({ person }) => person)
      .filter(({ id }) => id !== event.organizer.id);
    return [event.organizer, ...guests].map(getCalendarPersonName).join(', ');
  }
}
