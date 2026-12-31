import { FieldErrorDirective } from '../../../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../../../shared/forms/required-label.directive';
import { TranslocoPipe } from '@jsverse/transloco';
import { Component, input, OnInit, output } from '@angular/core';
import {
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DateInputComponent } from '../../../../../../shared/forms/date-input/date-input.component';
import { PhoneInputComponent } from '../../../../../../shared/forms/phone-input/phone-input.component';
import { createRequiredTextControl } from '../../../../../../shared/forms/required-text-control';
import {
  dateFormatValidator,
  dateRangeValidator,
} from '../../../../../../shared/forms/validators/dateFormatValidator';
import { DATE_LIMITS } from '@shared-validation/calendar-date-range';
import {
  ICreateContact,
  IPatientContact,
} from '../../../../../../shared/models/contact.model';
import { TContactForm } from './contact-dialog.model';
import { StandardFormDirective } from '../../../../../../shared/forms/standard-form.directive';

@Component({
  selector: 'app-contact-dialog',
  imports: [
    TranslocoPipe,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    DialogModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    DateInputComponent,
    PhoneInputComponent,
  ],
  templateUrl: './contact-dialog.component.html',
  styleUrl: './contact-dialog.component.css',
})
export class ContactDialogComponent implements OnInit {
  // Dialog state and patient page actions.
  readonly contact = input<IPatientContact>();
  readonly saving = input(false);
  readonly closed = output<void>();
  readonly submitted = output<ICreateContact>();

  // Contact fields and validation.
  readonly form: FormGroup<TContactForm>;

  constructor(private readonly builder: NonNullableFormBuilder) {
    this.form = this.initializeForm();
  }

  ngOnInit(): void {
    const contact = this.contact();
    if (!contact) return;

    this.form.reset({
      ...contact,
      birthday: contact.birthday.slice(0, 10),
      residentPlace: contact.residentPlace ?? '',
      livingAddress: contact.livingAddress ?? '',
      whatsappNumber: contact.whatsappNumber ?? '',
      fiscalCode: contact.fiscalCode ?? '',
      notes: contact.notes ?? '',
    });
  }

  submitContact(): void {
    if (this.saving()) return;
    const values = this.form.getRawValue();
    this.submitted.emit({
      ...values,
      residentPlace: values.residentPlace.trim(),
      livingAddress: values.livingAddress.trim(),
      whatsappNumber:
        values.whatsappNumber.trim() ||
        (this.contact() ? null : values.phoneNumber),
      fiscalCode: values.fiscalCode.trim() || null,
      notes: values.notes.trim() || null,
    });
  }

  private initializeForm(): FormGroup<TContactForm> {
    const phone = Validators.pattern(/^\+?\d[\d\s()-]{5,29}$/);

    return this.builder.group({
      name: createRequiredTextControl(100),
      surname: createRequiredTextControl(100),
      birthPlace: createRequiredTextControl(150),
      birthday: [
        '',
        [
          Validators.required,
          dateFormatValidator,
          dateRangeValidator(DATE_LIMITS.birthday),
        ],
      ],
      profession: createRequiredTextControl(150),
      phoneNumber: ['', [Validators.required, phone]],
      email: ['', [Validators.email, Validators.maxLength(254)]],
      relation: createRequiredTextControl(150),
      residentPlace: createRequiredTextControl(500),
      livingAddress: createRequiredTextControl(500),
      whatsappNumber: ['', phone],
      fiscalCode: ['', Validators.maxLength(32)],
      notes: ['', Validators.maxLength(5000)],
    });
  }
}
