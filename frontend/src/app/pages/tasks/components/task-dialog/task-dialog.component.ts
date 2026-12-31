import { FieldErrorDirective } from '../../../../shared/forms/field-error.directive';
import { Component, input, type OnInit, output, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { LocalizedDatePipe } from '../../../../core/i18n/localized-date.pipe';
import { LocalizedLabelsPipe } from '../../../../core/i18n/localized-labels.pipe';
import { TaskPersonNamePipe } from '../../pipes/task-person-name.pipe';
import {
  type ITask,
  taskStatusOptions,
  type TTaskStatus,
} from '../../tasks.model';
import { TaskCommentsComponent } from '../task-comments/task-comments.component';
import { TaskPriorityBadgeComponent } from '../task-priority-badge/task-priority-badge.component';
import { StandardFormDirective } from '../../../../shared/forms/standard-form.directive';
import { RequiredLabelDirective } from '../../../../shared/forms/required-label.directive';

interface ITaskStatusForm {
  status: FormControl<TTaskStatus>;
}

@Component({
  selector: 'app-task-dialog',
  imports: [
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    TranslocoPipe,
    ButtonModule,
    DialogModule,
    SelectModule,
    LocalizedDatePipe,
    LocalizedLabelsPipe,
    TaskPriorityBadgeComponent,
    TaskPersonNamePipe,
    TaskCommentsComponent,
  ],
  templateUrl: './task-dialog.component.html',
  styleUrl: './task-dialog.component.css',
})
export class TaskDialogComponent implements OnInit {
  // Preview data and actions.
  readonly task = input.required<ITask>();
  readonly saving = input.required<boolean>();
  readonly error = input<string | null>(null);
  readonly canManage = input.required<boolean>();
  readonly canMove = input.required<boolean>();
  readonly editRequested = output<void>();
  readonly closed = output<void>();
  readonly moved = output<TTaskStatus>();
  readonly deleted = output<void>();

  // Status selection and delete confirmation.
  protected readonly statusForm = this.createStatusForm();
  protected readonly confirmingDelete = signal(false);
  protected readonly statusOptions = taskStatusOptions;

  ngOnInit(): void {
    this.statusForm.reset({ status: this.task().status });
  }

  protected submitStatus(): void {
    this.moved.emit(this.statusForm.controls.status.value);
  }

  private createStatusForm(): FormGroup<ITaskStatusForm> {
    return new FormGroup({
      status: new FormControl<TTaskStatus>('new', {
        nonNullable: true,
        validators: Validators.required,
      }),
    });
  }
}
