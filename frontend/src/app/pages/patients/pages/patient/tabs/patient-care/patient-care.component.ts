import { TranslocoPipe } from '@jsverse/transloco';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import { Component, DestroyRef, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TextareaModule } from 'primeng/textarea';
import { DATE_LIMITS } from '@shared-validation/calendar-date-range';
import type { ETreatment } from '@prisma-shared/enums';
import type { EWeekDayIndex } from '@shared/week-day-index';
import {
  IPatientCare,
  IPatientCareInput,
  ITherapistOption,
  ITreatmentRecord,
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
import { MAX_TREATMENT_GROUPS } from '../../../../config';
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
  // Therapist options loaded for the treatment editor.
  readonly therapists = signal<ITherapistOption[]>([]);
  readonly loadingTherapists = signal(false);
  readonly therapistsLoadFailed = signal(false);
  private savedCare: IPatientCare | null = null;

  constructor(
    private readonly builder: NonNullableFormBuilder,
    private readonly route: ActivatedRoute,
    private readonly patientCareService: PatientCareService,
    private readonly destroyRef: DestroyRef,
    readonly patientForm: PatientFormService,
  ) {
    this.form = this.initializeForm();
  }

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => this.resetForm(data['care'] as IPatientCare | null));
    void this.getTherapists();
  }

  async getTherapists(): Promise<void> {
    this.loadingTherapists.set(true);
    this.therapistsLoadFailed.set(false);
    try {
      this.therapists.set(
        await this.patientCareService.getTherapists(
          patientId(this.route.snapshot),
        ),
      );
    } catch {
      this.therapistsLoadFailed.set(true);
    } finally {
      this.loadingTherapists.set(false);
    }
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
          ? this.patientCareService.update(id, payload)
          : this.patientCareService.create(id, payload),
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
        ? treatments.flatMap(({ treatment, frequency, therapistIds }) =>
            treatment ? [{ treatment, frequency, therapistIds }] : [],
          )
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
        (control) => this.validateTreatmentGroups(control),
      ),
    });
  }

  private validateTreatmentGroups(
    control: AbstractControl,
  ): ValidationErrors | null {
    if (control.pristine) return null;

    const groups = control as FormArray<FormGroup<IPatientTreatmentForm>>;
    if (groups.controls.some((group) => group.invalid)) return null;

    const keys = groups
      .getRawValue()
      .map(({ treatment, frequency, therapistIds }) =>
        JSON.stringify([
          treatment,
          [...frequency].sort(),
          [...therapistIds].sort(),
        ]),
      );
    return new Set(keys).size === keys.length
      ? null
      : { duplicateTreatment: true };
  }

  private createTreatmentGroup(
    row?: ITreatmentRecord,
  ): FormGroup<IPatientTreatmentForm> {
    return this.builder.group({
      treatment: new FormControl<ETreatment | null>(
        row?.treatment ?? null,
        Validators.required,
      ),
      frequency: this.builder.control<EWeekDayIndex[]>(
        row?.frequency ?? [],
        Validators.required,
      ),
      therapistIds: this.builder.control<string[]>(row?.therapistIds ?? []),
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
  treatment: FormControl<ETreatment | null>;
  frequency: FormControl<EWeekDayIndex[]>;
  therapistIds: FormControl<string[]>;
}
