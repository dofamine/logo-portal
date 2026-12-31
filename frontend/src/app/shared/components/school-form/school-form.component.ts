import { FieldErrorDirective } from '../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../shared/forms/required-label.directive';
import { LocalizedMessagePipe } from '../../../core/i18n/localized-message.pipe';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  Component,
  computed,
  input,
  OnChanges,
  output,
  SimpleChanges,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { TextareaModule } from 'primeng/textarea';
import { ICreateSchool, ISchool } from '../../models/school.model';
import { createRequiredTextControl } from '../../forms/required-text-control';
import { PhoneInputComponent } from '../../forms/phone-input/phone-input.component';
import { SCHOOL_FIELDS, SCHOOL_TEXT_FIELDS } from './school-form.config';
import { StandardFormDirective } from '../../forms/standard-form.directive';

interface ISchoolForm {
  name: FormControl<string>;
  plesso: FormControl<string>;
  address: FormControl<string>;
  phoneNumber: FormControl<string>;
  email: FormControl<string>;
  notes: FormControl<string>;
}

@Component({
  selector: 'app-school-form',
  imports: [
    LocalizedMessagePipe,
    TranslocoPipe,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    MessageModule,
    PhoneInputComponent,
  ],
  templateUrl: './school-form.component.html',
  styleUrl: './school-form.component.css',
})
export class SchoolFormComponent implements OnChanges {
  // Form context and user intents.
  readonly school = input<ISchool | null>(null);
  readonly cancelled = output<void>();
  readonly saving = input(false);
  readonly error = input('');
  readonly submitted = output<ICreateSchool>();

  // Form controls and field presentation.
  readonly fields = SCHOOL_FIELDS;
  readonly submitLabel = computed(() =>
    this.school() ? 'ui.saveChanges' : 'ui.createSchool',
  );
  readonly form: FormGroup<ISchoolForm>;

  constructor(private readonly formBuilder: NonNullableFormBuilder) {
    this.form = this.initializeForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['school']) {
      const school = this.school();
      this.form.reset({
        ...school,
        phoneNumber: school?.phoneNumber ?? '',
        notes: school?.notes ?? '',
      });
    }

    if (!changes['saving']) return;

    if (this.saving()) {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
  }

  submit(): void {
    if (this.saving()) return;

    const values = this.form.getRawValue();
    this.submitted.emit({
      name: values.name.trim(),
      plesso: values.plesso.trim(),
      address: values.address.trim(),
      phoneNumber: values.phoneNumber.trim() || null,
      email: values.email.trim().toLowerCase(),
      notes: values.notes.trim(),
    });
  }

  private initializeForm(): FormGroup<ISchoolForm> {
    const { name, plesso, address, email } = SCHOOL_TEXT_FIELDS;

    return this.formBuilder.group({
      name: createRequiredTextControl(name.maxLength),
      plesso: createRequiredTextControl(plesso.maxLength),
      address: createRequiredTextControl(address.maxLength),
      phoneNumber: ['', Validators.pattern(/^\+?\d[\d\s()-]{5,29}$/)],
      email: ['', [Validators.email, Validators.maxLength(email.maxLength)]],
      notes: ['', Validators.maxLength(5000)],
    });
  }
}
