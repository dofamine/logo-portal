import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { IProjectedWorkloadSlot } from '@scheduling/projected-workload.contract';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { getCalendarPersonName } from '../../../../../../features/scheduling/calendar.model';
import { TREATMENT_LABELS } from '../../../../../../shared/constants/patient-treatments';

@Component({
  selector: 'app-projected-slot-preview',
  imports: [ButtonModule, DialogModule, TranslocoPipe],
  templateUrl: './projected-slot-preview.component.html',
  styleUrls: [
    '../../../../../../features/scheduling/event-details.css',
    './projected-slot-preview.component.css',
  ],
})
export class ProjectedSlotPreviewComponent {
  // Slot details and dialog actions.
  readonly slot = input.required<IProjectedWorkloadSlot>();
  readonly closed = output<void>();
  readonly edited = output<void>();
  protected readonly personName = getCalendarPersonName;
  protected readonly treatmentLabels = TREATMENT_LABELS;
}
