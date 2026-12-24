import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedLabelsPipe } from '../../../../../../core/i18n/localized-labels.pipe';
import { Component, input, output } from '@angular/core';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { MultiselectActionsComponent } from '../../../../../../shared/components/multiselect-actions/multiselect-actions.component';
import { ControlErrorPipe } from '../../../../../../shared/pipes/control-error.pipe';
import { TREATMENT_OPTIONS } from '../../../../../../shared/constants/patient-treatments';
import { MAX_TREATMENT_GROUPS } from '../../../../config';
import type { IPatientTreatmentForm } from '../../tabs/patient-care/patient-care.component';

@Component({
  selector: 'app-patient-treatments',
  imports: [
    TranslocoPipe,
    LocalizedLabelsPipe,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    MultiSelectModule,
    MultiselectActionsComponent,
    ControlErrorPipe,
  ],
  templateUrl: './patient-treatments.component.html',
  styleUrl: './patient-treatments.component.css',
})
export class PatientTreatmentsComponent {
  // Form and editing actions provided by the patient page.
  readonly treatments =
    input.required<FormArray<FormGroup<IPatientTreatmentForm>>>();
  readonly add = output<void>();
  readonly remove = output<number>();

  // Treatment options and limits.
  readonly options = TREATMENT_OPTIONS;
  readonly maxGroups = MAX_TREATMENT_GROUPS;
}
