import { FieldErrorDirective } from '../../../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../../../shared/forms/required-label.directive';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedLabelsPipe } from '../../../../../../core/i18n/localized-labels.pipe';
import { Component, input, output } from '@angular/core';
import {
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { EWeekDayIndex } from '@shared/week-day-index';
import { TREATMENT_OPTIONS } from '../../../../../../shared/constants/patient-treatments';
import { MAX_TREATMENT_GROUPS } from '../../../../config';
import type { ITherapistOption } from '../../../../services/patient-care.service';
import type { IPatientTreatmentForm } from '../../tabs/patient-care/patient-care.component';

@Component({
  selector: 'app-patient-treatments',
  imports: [
    TranslocoPipe,
    LocalizedLabelsPipe,
    ReactiveFormsModule,
    FieldErrorDirective,
    RequiredLabelDirective,
    ButtonModule,
    ChipModule,
    MultiSelectModule,
    SelectModule,
  ],
  templateUrl: './patient-treatments.component.html',
  styleUrl: './patient-treatments.component.css',
})
export class PatientTreatmentsComponent {
  // Form and editing actions provided by the patient page.
  readonly treatments =
    input.required<FormArray<FormGroup<IPatientTreatmentForm>>>();
  readonly saving = input.required<boolean>();
  readonly add = output<void>();
  readonly remove = output<number>();

  // Therapist options and their request state.
  readonly therapists = input.required<ITherapistOption[]>();
  readonly loadingTherapists = input.required<boolean>();
  readonly therapistsLoadFailed = input.required<boolean>();
  readonly retryTherapists = output<void>();

  // Treatment options and limits.
  readonly options = TREATMENT_OPTIONS;
  readonly maxGroups = MAX_TREATMENT_GROUPS;
  readonly weekDays = Object.values(EWeekDayIndex).filter(
    (value) => typeof value === 'number',
  );

  updateFrequency(
    control: FormControl<EWeekDayIndex[]>,
    day: EWeekDayIndex,
  ): void {
    if (this.saving() || control.disabled) return;

    const selectedDays = control.value;
    const frequency = selectedDays.includes(day)
      ? selectedDays.filter((selected) => selected !== day)
      : [...selectedDays, day].sort((a, b) => a - b);
    control.markAsDirty();
    control.setValue(frequency);
  }
}
