import { TranslocoPipe } from '@jsverse/transloco';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import { Component, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TextareaModule } from 'primeng/textarea';
import { DATE_LIMITS } from '@shared-validation/calendar-date-range';
import { ETreatment } from '@prisma-shared/enums';
import {
  IPatientCare,
  IPatientCareInput,
  ITreatmentInput,
  PatientCareService,
} from '../../../../services/patient-care.service';
import { UnsavedChangesService } from '../../../../../../core/services/unsaved-changes.service';
import { DateInputComponent } from '../../../../../../shared/forms/date-input/date-input.component';
import {
  dateFormatValidator,
  dateRangeValidator,
} from '../../../../../../shared/forms/validators/dateFormatValidator';
import { ControlErrorPipe } from '../../../../../../shared/pipes/control-error.pipe';
import { UnsavedChangesDirective } from '../../../../../../shared/directives/unsaved-changes.directive';
import { PatientTreatmentsComponent } from '../../components/patient-treatments/patient-treatments.component';
import { PatientFormService } from '../../patient-form.service';
import { PatientTabSaveComponent } from '../../components/patient-tab-save/patient-tab-save.component';
import { patientId } from '../../../../resolvers/patient-tab.resolvers';
import {
  MAX_TREATMENT_GROUPS,
  TREATMENT_MONTHLY_COUNT,
} from '../../../../config';
import { ScrollToInvalidDirective } from '../../../../../../shared/directives/scroll-to-invalid.directive';

@Component({
  selector: 'app-patient-care',
  providers: [PatientFormService, UnsavedChangesService],
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    ScrollToInvalidDirective,
    TextareaModule,
    DateInputComponent,
    ControlErrorPipe,
    PatientTreatmentsComponent,
    UnsavedChangesDirective,
    PatientTabSaveComponent,
  ],
  templateUrl: './patient-care.component.html',
  styleUrls: ['../patient-tab.css', './patient-care.component.css'],
})
export class PatientCareComponent implements OnInit, IUnsavedChangesPage {
  // Care form and last saved care record.
  readonly form: FormGroup<IPatientCareForm>;
  private savedCare: IPatientCare | null = null;

  constructor(
    private readonly builder: NonNullableFormBuilder,
    private readonly route: ActivatedRoute,
    private readonly care: PatientCareService,
    private readonly destroyRef: DestroyRef,
    readonly patientForm: PatientFormService,
  ) {
    this.form = this.initializeForm();
  }

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => this.resetForm(data['care'] as IPatientCare | null));
  }

  addTreatment(): void {
    const treatments = this.form.controls.treatments;
    if (this.patientForm.saving() || treatments.length >= MAX_TREATMENT_GROUPS)
      return;

    treatments.markAsDirty();
    treatments.push(this.createTreatmentGroup());
  }

  removeTreatment(index: number): void {
    if (this.patientForm.saving()) return;

    const treatments = this.form.controls.treatments;
    treatments.markAsDirty();
    treatments.removeAt(index);
  }

  async save(): Promise<void> {
    const id = patientId(this.route.snapshot);
    const payload = this.getPayload();

    await this.patientForm.save(
      this.form,
      () =>
        this.savedCare
          ? this.care.update(id, payload)
          : this.care.create(id, payload),
      (care) => this.resetForm(care),
    );
  }

  canLeave(): boolean | Promise<boolean> {
    return this.patientForm.canLeave(this.form);
  }

  private getPayload(): IPatientCareInput {
    const { diagnosis, diagnosisDate, treatmentNotes, treatments } =
      this.form.getRawValue();

    return {
      diagnosis: diagnosis.trim() || null,
      diagnosisDate: diagnosisDate || null,
      notes: treatmentNotes.trim() || null,
      treatments: this.form.controls.treatments.dirty
        ? treatments.map(({ types, timesPerMonth }) => ({
            treatments: types,
            timesPerMonth: timesPerMonth ?? TREATMENT_MONTHLY_COUNT.min,
          }))
        : undefined,
    };
  }

  private resetForm(care: IPatientCare | null): void {
    this.savedCare = care;
    const groups = this.form.controls.treatments;
    groups.clear();
    for (const row of care?.treatments ?? [])
      groups.push(this.createTreatmentGroup(row));
    this.form.reset({
      diagnosis: care?.diagnosis ?? '',
      diagnosisDate: care?.diagnosisDate?.slice(0, 10) ?? '',
      treatmentNotes: care?.notes ?? '',
      treatments: groups.getRawValue(),
    });
  }

  private initializeForm(): FormGroup<IPatientCareForm> {
    return this.builder.group({
      diagnosis: ['', Validators.maxLength(5000)],
      diagnosisDate: [
        '',
        [dateFormatValidator, dateRangeValidator(DATE_LIMITS.diagnosisDate)],
      ],
      treatmentNotes: ['', Validators.maxLength(5000)],
      treatments: this.builder.array<FormGroup<IPatientTreatmentForm>>(
        [],
        (control) => {
          // Legacy text schedules can map to the same monthly count.
          if (control.pristine) return null;

          const rows = control.value as {
            types: ETreatment[];
            timesPerMonth: number | null;
          }[];
          const keys = rows.map((row) =>
            JSON.stringify([[...row.types].sort(), row.timesPerMonth]),
          );
          return new Set(keys).size === keys.length
            ? null
            : { duplicateTreatment: true };
        },
      ),
    });
  }

  private createTreatmentGroup(
    row?: ITreatmentInput,
  ): FormGroup<IPatientTreatmentForm> {
    // The migration retained treatment rows whose only type was removed.
    const types = row?.treatments ?? [];
    const requiresType = !row || types.length > 0;

    return this.builder.group({
      types: this.builder.control<ETreatment[]>(
        types,
        requiresType ? Validators.required : null,
      ),
      timesPerMonth: new FormControl<number | null>(
        row?.timesPerMonth ?? TREATMENT_MONTHLY_COUNT.min,
        [
          Validators.required,
          Validators.min(TREATMENT_MONTHLY_COUNT.min),
          Validators.max(TREATMENT_MONTHLY_COUNT.max),
          Validators.pattern(/^\d+$/),
        ],
      ),
    });
  }
}

interface IPatientCareForm {
  diagnosis: FormControl<string>;
  diagnosisDate: FormControl<string>;
  treatmentNotes: FormControl<string>;
  treatments: FormArray<FormGroup<IPatientTreatmentForm>>;
}

export interface IPatientTreatmentForm {
  types: FormControl<ETreatment[]>;
  timesPerMonth: FormControl<number | null>;
}
