import { Component, computed, input, type OnInit, output } from '@angular/core';
import {
  type AbstractControl,
  type FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import type { TCalendarTreatment } from '@scheduling/calendar.contract';
import {
  CALENDAR_DESCRIPTION_MAX_LENGTH,
  CALENDAR_TITLE_MAX_LENGTH,
} from '@scheduling/calendar-policy';
import {
  type IProjectedWorkloadOptions,
  type IProjectedWorkloadRequest,
  type IProjectedWorkloadSlot,
  projectedWorkloadTimePattern,
  type TWorkloadRoom,
} from '@scheduling/projected-workload.contract';
import type { EWeekDayIndex } from '@shared/week-day-index';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { LocalizedLabelsPipe } from '../../../../../../core/i18n/localized-labels.pipe';
import { calendarTimePickerStepMinutes } from '../../../../../../features/scheduling/calendar.constants';
import { getCalendarPersonName } from '../../../../../../features/scheduling/calendar.model';
import { createCalendarPickerTime } from '../../../../../../features/scheduling/calendar-time';
import { TREATMENT_OPTIONS } from '../../../../../../shared/constants/patient-treatments';
import { FieldErrorDirective } from '../../../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../../../shared/forms/required-label.directive';
import { StandardFormDirective } from '../../../../../../shared/forms/standard-form.directive';
import { workloadPlaceOptions } from '../../../../workload-grid';

interface IProjectedSlotForm {
  title: FormControl<string>;
  description: FormControl<string>;
  startTime: FormControl<string>;
  endTime: FormControl<string>;
  treatment: FormControl<TCalendarTreatment | null>;
  place: FormControl<TWorkloadRoom | null>;
  patientIds: FormControl<string[]>;
  therapistId: FormControl<string>;
}

@Component({
  selector: 'app-projected-slot-form',
  imports: [
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    MultiSelectModule,
    SelectModule,
    TextareaModule,
    ReactiveFormsModule,
    TranslocoPipe,
    LocalizedLabelsPipe,
    FieldErrorDirective,
    RequiredLabelDirective,
    StandardFormDirective,
  ],
  templateUrl: './projected-slot-form.component.html',
  styleUrl: './projected-slot-form.component.css',
})
export class ProjectedSlotFormComponent implements OnInit {
  // Slot, directory options and dialog actions.
  readonly slot = input<IProjectedWorkloadSlot | null>(null);
  readonly weekday = input.required<EWeekDayIndex>();
  readonly options = input<IProjectedWorkloadOptions | null>(null);
  readonly loadingOptions = input(false);
  readonly optionsLoadFailed = input(false);
  readonly saving = input(false);
  readonly saveFailed = input(false);
  readonly closed = output<void>();
  readonly saved = output<IProjectedWorkloadRequest>();
  readonly optionsRetried = output<void>();

  // Form controls and display options.
  protected form!: FormGroup<IProjectedSlotForm>;
  protected readonly titleMaxLength = CALENDAR_TITLE_MAX_LENGTH;
  protected readonly descriptionMaxLength = CALENDAR_DESCRIPTION_MAX_LENGTH;
  protected readonly timePickerStepMinutes = calendarTimePickerStepMinutes;
  protected readonly timeReference = createCalendarPickerTime(12);
  protected readonly treatmentOptions = TREATMENT_OPTIONS;
  protected readonly placeOptions = workloadPlaceOptions;
  protected readonly patients = computed(() =>
    this.getPersonOptions(this.options()?.patients),
  );
  protected readonly therapists = computed(() =>
    this.getPersonOptions(this.options()?.therapists),
  );

  constructor(private readonly formBuilder: NonNullableFormBuilder) {}

  ngOnInit(): void {
    this.form = this.createForm(this.slot());
  }

  protected submitSlot(): void {
    const { title, description, treatment, place, ...fields } =
      this.form.getRawValue();
    if (!treatment || !place || !this.options()) return;

    this.saved.emit({
      ...fields,
      weekday: this.weekday(),
      title: title.trim(),
      description: description.trim(),
      treatment,
      place,
    });
  }

  private createForm(
    slot: IProjectedWorkloadSlot | null,
  ): FormGroup<IProjectedSlotForm> {
    return this.formBuilder.group(
      {
        title: [
          slot?.title ?? '',
          [
            Validators.required,
            this.validateRequiredText,
            Validators.maxLength(this.titleMaxLength),
          ],
        ],
        description: [
          slot?.description ?? '',
          Validators.maxLength(this.descriptionMaxLength),
        ],
        startTime: this.createTimeControl(slot?.startTime),
        endTime: this.createTimeControl(slot?.endTime),
        treatment: this.formBuilder.control<TCalendarTreatment | null>(
          slot?.treatment ?? null,
          Validators.required,
        ),
        place: this.formBuilder.control<TWorkloadRoom | null>(
          slot?.place ?? null,
          Validators.required,
        ),
        patientIds: this.formBuilder.control(
          slot?.patients.map(({ id }) => id) ?? [],
          Validators.required,
        ),
        therapistId: [slot?.therapist.id ?? '', Validators.required],
      },
      { validators: this.validateTimeRange },
    );
  }

  private createTimeControl(time = ''): FormControl<string> {
    return this.formBuilder.control(time, [
      Validators.required,
      Validators.pattern(projectedWorkloadTimePattern),
    ]);
  }

  private getPersonOptions(
    people: IProjectedWorkloadOptions['patients'] = [],
  ): { id: string; label: string }[] {
    return people.map((person) => ({
      id: person.id,
      label: getCalendarPersonName(person),
    }));
  }

  private validateRequiredText(
    control: AbstractControl<string>,
  ): ValidationErrors | null {
    return control.value.trim() ? null : { required: true };
  }

  private validateTimeRange(control: AbstractControl): ValidationErrors | null {
    const { startTime, endTime } = (control as FormGroup<IProjectedSlotForm>)
      .controls;
    return startTime.valid && endTime.valid && startTime.value >= endTime.value
      ? { invalidRange: true }
      : null;
  }
}
