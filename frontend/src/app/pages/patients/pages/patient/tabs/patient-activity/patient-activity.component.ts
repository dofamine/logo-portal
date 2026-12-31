import { FieldErrorDirective } from '../../../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../../../shared/forms/required-label.directive';
import { TranslocoPipe } from '@jsverse/transloco';
import { LocalizedLabelsPipe } from '../../../../../../core/i18n/localized-labels.pipe';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import { Component, DestroyRef, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { EActivity } from '@prisma-shared/enums';
import {
  IPatientActivity,
  IPatientActivityInput,
  PatientActivityService,
} from '../../../../services/patient-activity.service';
import { UnsavedChangesService } from '../../../../../../core/services/unsaved-changes.service';
import { createRequiredTextControl } from '../../../../../../shared/forms/required-text-control';
import { UnsavedChangesDirective } from '../../../../../../shared/directives/unsaved-changes.directive';
import { ACTIVITY_OPTIONS } from '../../../../config';
import { PatientSchoolComponent } from '../../components/patient-school/patient-school.component';
import { PatientFormService } from '../../patient-form.service';
import { PatientTabSaveComponent } from '../../components/patient-tab-save/patient-tab-save.component';
import { patientId } from '../../../../resolvers/patient-tab.resolvers';
import { StandardFormDirective } from '../../../../../../shared/forms/standard-form.directive';

interface ISchoolYearOption {
  label: string;
  value: string;
}

const SCHOOL_YEAR_START_MONTH = 8; // September, zero-based.
const SCHOOL_YEAR_HISTORY = 50;

@Component({
  selector: 'app-patient-activity',
  providers: [PatientFormService, UnsavedChangesService],
  imports: [
    TranslocoPipe,
    LocalizedLabelsPipe,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    InputTextModule,
    SelectModule,
    PatientSchoolComponent,
    UnsavedChangesDirective,
    PatientTabSaveComponent,
  ],
  templateUrl: './patient-activity.component.html',
  styleUrls: ['../patient-tab.css', './patient-activity.component.css'],
})
export class PatientActivityComponent implements OnInit, IUnsavedChangesPage {
  // Activity form and options.
  readonly form: FormGroup<IPatientActivityForm>;
  readonly activityOptions = ACTIVITY_OPTIONS;
  readonly schoolYearOptions = signal<ISchoolYearOption[]>([]);
  readonly EActivity = EActivity;
  // School creation in progress.
  readonly schoolBusy = signal(false);
  private savedActivity: IPatientActivity | null = null;

  constructor(
    private readonly builder: NonNullableFormBuilder,
    private readonly route: ActivatedRoute,
    private readonly activities: PatientActivityService,
    private readonly destroyRef: DestroyRef,
    readonly patientForm: PatientFormService,
  ) {
    this.form = this.initializeForm();
  }

  ngOnInit(): void {
    this.form.controls.activity.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((activity) => this.updateActivityFields(activity));
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) =>
        this.resetForm(data['activity'] as IPatientActivity | null),
      );
  }

  updateSchool(id: string | null): void {
    const school = this.form.controls.student.controls.schoolId;
    school.setValue(id);
    school.markAsDirty();
  }

  async save(): Promise<void> {
    if (this.schoolBusy()) return;

    const id = patientId(this.route.snapshot);
    const payload = this.getPayload();

    await this.patientForm.save(
      this.form,
      () =>
        this.savedActivity
          ? this.activities.update(id, payload)
          : this.activities.create(id, payload),
      (activity) => this.resetForm(activity),
    );
  }

  canLeave(): boolean | Promise<boolean> {
    return this.patientForm.canLeave(this.form, this.schoolBusy());
  }

  private getPayload(): IPatientActivityInput {
    const { activity, profession, student } = this.form.getRawValue();
    const isStudent = activity === EActivity.student;

    return {
      activity,
      profession:
        activity === EActivity.work ? profession.trim() || null : null,
      schoolId: isStudent ? student.schoolId : null,
      classInfo: isStudent
        ? {
            class: student.class.trim(),
            section: student.section.trim() || null,
            schoolYear: student.schoolYear,
          }
        : null,
    };
  }

  private resetForm(activity: IPatientActivity | null): void {
    const schoolYear = activity?.classInfo?.schoolYear ?? '';
    this.savedActivity = activity;
    this.schoolYearOptions.set(this.getSchoolYearOptions(schoolYear));
    this.form.reset({
      activity: activity?.activity ?? EActivity.none,
      profession: activity?.profession ?? '',
      student: {
        class: activity?.classInfo?.class ?? '',
        section: activity?.classInfo?.section ?? '',
        schoolYear,
        schoolId: activity?.schoolId ?? null,
      },
    });
  }

  private getSchoolYearOptions(savedSchoolYear: string): ISchoolYearOption[] {
    const today = new Date();
    const currentYear =
      today.getFullYear() - Number(today.getMonth() < SCHOOL_YEAR_START_MONTH);
    const years = Array.from(
      { length: SCHOOL_YEAR_HISTORY + 1 },
      (_, index) => {
        const startYear = currentYear - index;
        return `${startYear}-${startYear + 1}`;
      },
    );

    if (savedSchoolYear && !years.includes(savedSchoolYear)) {
      years.push(savedSchoolYear);
      years.sort().reverse();
    }

    return years.map((value) => ({ value, label: value.replace('-', ' - ') }));
  }

  private updateActivityFields(activity: EActivity): void {
    const { student, profession } = this.form.controls;
    const options = { emitEvent: false };
    if (activity === EActivity.student) student.enable(options);
    else student.disable(options);

    if (activity === EActivity.work) profession.enable(options);
    else profession.disable(options);
  }

  private initializeForm(): FormGroup<IPatientActivityForm> {
    return this.builder.group({
      activity: this.builder.control<EActivity>(EActivity.none),
      profession: ['', Validators.maxLength(200)],
      student: this.initializeStudentForm(),
    });
  }

  private initializeStudentForm(): FormGroup<IPatientStudentForm> {
    return this.builder.group({
      class: createRequiredTextControl(200),
      section: ['', Validators.maxLength(200)],
      schoolYear: ['', Validators.required],
      schoolId: new FormControl<string | null>(null, Validators.required),
    });
  }
}

interface IPatientActivityForm {
  activity: FormControl<EActivity>;
  profession: FormControl<string>;
  student: FormGroup<IPatientStudentForm>;
}

interface IPatientStudentForm {
  class: FormControl<string>;
  section: FormControl<string>;
  schoolYear: FormControl<string>;
  schoolId: FormControl<string | null>;
}
