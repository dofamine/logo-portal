import { Component, computed, input, output } from '@angular/core';
import { ECalendarEventType } from '@scheduling/calendar.contract';
import { TranslocoPipe } from '@jsverse/transloco';
import { getCalendarEventColors } from '../../../../features/scheduling/calendar-event-colors';
import { getCalendarTimeRangeLabel } from '../../../../features/scheduling/calendar-time';
import { getCalendarPersonName } from '../../../../features/scheduling/calendar.model';
import type { TWorkloadGridItem } from '../../workload.model';

@Component({
  selector: 'app-workload-event-card',
  imports: [TranslocoPipe],
  templateUrl: './workload-event-card.component.html',
  styleUrl: './workload-event-card.component.css',
})
export class WorkloadEventCardComponent {
  // Booking and action.
  readonly item = input.required<TWorkloadGridItem>();
  readonly locale = input.required<string>();
  readonly opened = output<void>();

  // Card display.
  protected readonly event = computed(() => {
    const item = this.item();
    return 'busy' in item || 'slot' in item ? null : item;
  });
  protected readonly slot = computed(() => {
    const item = this.item();
    return 'slot' in item ? item.slot : null;
  });
  protected readonly timeLabel = computed(() =>
    getCalendarTimeRangeLabel(this.item(), this.locale()),
  );
  protected readonly colors = computed(() => {
    const item = this.item();
    return 'slot' in item
      ? getCalendarEventColors({
          eventType: ECalendarEventType.therapy,
          treatment: item.slot.treatment,
        })
      : getCalendarEventColors(item, this.event()?.response === 'pending');
  });
  protected readonly therapists = computed(() => this.getTherapistNames());
  protected readonly declined = computed(() => {
    const guests = this.event()?.guests ?? [];
    return (
      guests.length > 0 && guests.every(({ status }) => status === 'declined')
    );
  });

  private getTherapistNames(): string {
    const slot = this.slot();
    if (slot) return getCalendarPersonName(slot.therapist);

    const event = this.event();
    if (!event) return '';
    const guests = event.guests
      .map(({ person }) => person)
      .filter(({ id }) => id !== event.organizer.id);
    return [event.organizer, ...guests].map(getCalendarPersonName).join(', ');
  }
}
