import { FieldErrorDirective } from '../../../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../../../shared/forms/required-label.directive';
import { TranslocoPipe } from '@jsverse/transloco';
import type { IUnsavedChangesPage } from '../../../../../../core/guards/unsaved-changes.guard';
import { Component, DestroyRef, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DATE_LIMITS } from '@shared-validation/calendar-date-range';
import { PatientModel } from '../../../../../../shared/models/patient.model';
import { PatientPersonalInfoService } from '../../../../services/patient-personal-info.service';
import { UnsavedChangesService } from '../../../../../../core/services/unsaved-changes.service';
import { DateInputComponent } from '../../../../../../shared/forms/date-input/date-input.component';
import { PhoneInputComponent } from '../../../../../../shared/forms/phone-input/phone-input.component';
import { createRequiredTextControl } from '../../../../../../shared/forms/required-text-control';
import {
  dateFormatValidator,
  dateRangeValidator,
} from '../../../../../../shared/forms/validators/dateFormatValidator';
import { UnsavedChangesDirective } from '../../../../../../shared/directives/unsaved-changes.directive';
import { PatientFormService } from '../../patient-form.service';
import { PatientTabSaveComponent } from '../../components/patient-tab-save/patient-tab-save.component';
import type { IPatientPersonalInfoRouteData } from '../../../../resolvers/patient-tab.resolvers';
import { StandardFormDirective } from '../../../../../../shared/forms/standard-form.directive';

@Component({
  selector: 'app-patient-personal',
  providers: [PatientFormService, UnsavedChangesService],
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    InputTextModule,
    TextareaModule,
    DateInputComponent,
    PhoneInputComponent,
    UnsavedChangesDirective,
    PatientTabSaveComponent,
  ],
  templateUrl: './patient-personal.component.html',
  styleUrls: ['../patient-tab.css', './patient-personal.component.css'],
})
export class PatientPersonalComponent implements OnInit, IUnsavedChangesPage {
  // Personal details form.
  readonly form: FormGroup<IPatientPersonalForm>;

  constructor(
    builder: NonNullableFormBuilder,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly patients: PatientPersonalInfoService,
    private readonly destroyRef: DestroyRef,
    readonly patientForm: PatientFormService,
  ) {
    this.form = this.initializeForm(builder);
  }

  get isNew(): boolean {
    return this.routeDetails.isNew;
  }

  private get routeDetails(): IPatientPersonalInfoRouteData {
    return this.route.snapshot.data['details'] as IPatientPersonalInfoRouteData;
  }

  ngOnInit(): void {
    this.route.data
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((data) => {
        const { patient } = data['details'] as IPatientPersonalInfoRouteData;
        this.form.reset(patient ?? new PatientModel());
      });
  }

  async save(): Promise<void> {
    const { id, isNew } = this.routeDetails;
    const values = this.form.getRawValue();
    const payload = {
      ...values,
      residentPlace: values.residentPlace.trim(),
      whatsappNumber: values.whatsappNumber || values.phoneNumber,
    };
    const result = await this.patientForm.save(
      this.form,
      () =>
        isNew
          ? this.patients.createPatient(payload)
          : this.patients.updatePatient(id, payload),
      (patient) => this.form.reset(patient),
      isNew ? 'ui.patientCreated' : 'ui.patientChangesSaved',
    );

    if (!result) return;

    const url = isNew
      ? this.router.createUrlTree(['/patients', result.id, 'personal'])
      : this.router.url;
    await this.router.navigateByUrl(url, {
      replaceUrl: true,
      onSameUrlNavigation: 'reload',
    });
  }

  canLeave(): boolean | Promise<boolean> {
    return this.patientForm.canLeave(this.form);
  }

  private initializeForm(
    builder: NonNullableFormBuilder,
  ): FormGroup<IPatientPersonalForm> {
    return builder.group({
      name: createRequiredTextControl(100),
      surname: createRequiredTextControl(100),
      fiscalCode: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[A-Za-z0-9]+$/),
          Validators.maxLength(32),
        ],
      ],
      birthday: [
        '',
        [
          Validators.required,
          dateFormatValidator,
          dateRangeValidator(DATE_LIMITS.birthday),
        ],
      ],
      email: ['', [Validators.email, Validators.maxLength(254)]],
      residentPlace: createRequiredTextControl(500),
      residentAddress: createRequiredTextControl(500),
      livingAddress: createRequiredTextControl(500),
      birthPlace: createRequiredTextControl(150),
      phoneNumber: ['', Validators.maxLength(50)],
      whatsappNumber: ['', Validators.maxLength(50)],
      notes: ['', Validators.maxLength(5000)],
    });
  }
}

interface IPatientPersonalForm {
  name: FormControl<string>;
  surname: FormControl<string>;
  fiscalCode: FormControl<string>;
  birthday: FormControl<string>;
  email: FormControl<string>;
  residentPlace: FormControl<string>;
  residentAddress: FormControl<string>;
  livingAddress: FormControl<string>;
  birthPlace: FormControl<string>;
  phoneNumber: FormControl<string>;
  whatsappNumber: FormControl<string>;
  notes: FormControl<string>;
}
