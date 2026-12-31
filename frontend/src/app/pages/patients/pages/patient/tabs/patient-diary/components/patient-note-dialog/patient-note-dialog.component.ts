import { FieldErrorDirective } from '../../../../../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../../../../../shared/forms/required-label.directive';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatDate } from '@angular/common';
import { Component, computed, input, OnInit, output } from '@angular/core';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ISavePatientNote } from '../../../../../../../../shared/models/patient-note.model';
import { DateInputComponent } from '../../../../../../../../shared/forms/date-input/date-input.component';
import { createRequiredTextControl } from '../../../../../../../../shared/forms/required-text-control';
import { dateFormatValidator } from '../../../../../../../../shared/forms/validators/dateFormatValidator';
import { TNoteDialog } from '../../patient-diary.model';
import { StandardFormDirective } from '../../../../../../../../shared/forms/standard-form.directive';

@Component({
  selector: 'app-patient-note-dialog',
  imports: [
    TranslocoPipe,
    ButtonModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    DateInputComponent,
  ],
  templateUrl: './patient-note-dialog.component.html',
  styleUrl: './patient-note-dialog.component.css',
})
export class PatientNoteDialogComponent implements OnInit {
  // Dialog mode and actions.
  readonly state = input.required<TNoteDialog>();
  readonly saving = input(false);
  readonly closed = output<void>();
  readonly submitted = output<ISavePatientNote>();
  readonly confirmed = output<void>();
  readonly title = computed(() => this.getDialogTitle());

  // Note form.
  readonly form: FormGroup<IPatientNoteForm>;

  constructor(builder: NonNullableFormBuilder) {
    this.form = this.createNoteForm(builder);
  }

  ngOnInit(): void {
    const state = this.state();
    if (state.mode !== 'edit') return;

    const { header, therapyDate, content } = state.note;
    this.form.reset({ header, therapyDate: therapyDate.slice(0, 10), content });
  }

  submitNote(): void {
    if (this.saving() || this.state().mode === 'delete') return;
    if (this.form.valid) this.submitted.emit(this.form.getRawValue());
  }

  private getDialogTitle(): string {
    switch (this.state().mode) {
      case 'create':
        return 'ui.createNote';
      case 'edit':
        return 'ui.editNote';
      case 'delete':
        return 'ui.deleteNote';
    }
  }

  private createNoteForm(
    builder: NonNullableFormBuilder,
  ): FormGroup<IPatientNoteForm> {
    return builder.group({
      header: createRequiredTextControl(200),
      therapyDate: [
        formatDate(new Date(), 'yyyy-MM-dd', 'en-US'),
        [Validators.required, dateFormatValidator],
      ],
      content: createRequiredTextControl(20000),
    });
  }
}

interface IPatientNoteForm {
  header: FormControl<string>;
  therapyDate: FormControl<string>;
  content: FormControl<string>;
}
