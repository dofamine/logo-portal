import { FieldErrorDirective } from '../../../../shared/forms/field-error.directive';
import { RequiredLabelDirective } from '../../../../shared/forms/required-label.directive';
import { StandardFormDirective } from '../../../../shared/forms/standard-form.directive';
import { Component, input, type OnInit, output, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { LocalizedLabelsPipe } from '../../../../core/i18n/localized-labels.pipe';
import { TasksService } from '../../../../core/services/tasks.service';
import { createRequiredTextControl } from '../../../../shared/forms/required-text-control';
import { getTaskAssigneeOption } from '../../task-person';
import {
  type ICreateTask,
  type ITask,
  taskPriorityOptions,
  type TTaskPriority,
} from '../../tasks.model';

interface ITaskForm {
  title: FormControl<string>;
  body: FormControl<string>;
  assigneeId: FormControl<string>;
  isPrivate: FormControl<boolean>;
  priority: FormControl<TTaskPriority>;
}

@Component({
  selector: 'app-task-form-dialog',
  imports: [
    ReactiveFormsModule,
    FieldErrorDirective,
    StandardFormDirective,
    RequiredLabelDirective,
    TranslocoPipe,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
    LocalizedLabelsPipe,
  ],
  templateUrl: './task-form-dialog.component.html',
  styleUrl: './task-form-dialog.component.css',
})
export class TaskFormDialogComponent implements OnInit {
  // Form data and actions.
  readonly task = input.required<ITask | null>();
  readonly currentUserId = input.required<string | undefined>();
  readonly saving = input.required<boolean>();
  readonly error = input<string | null>(null);
  readonly closed = output<void>();
  readonly submitted = output<ICreateTask>();
  protected readonly taskForm = this.createTaskForm();
  protected readonly priorityOptions = taskPriorityOptions;

  // Assignee directory.
  protected readonly assignees = signal<{ id: string; displayName: string }[]>(
    [],
  );
  protected readonly loadingAssignees = signal(false);
  protected readonly assigneesLoadFailed = signal(false);

  constructor(private readonly tasksService: TasksService) {}

  ngOnInit(): void {
    const task = this.task();
    if (task) {
      this.taskForm.patchValue(task);
      this.assignees.set([getTaskAssigneeOption(task.assignee)]);
    }
    void this.loadAssignees();
  }

  protected async loadAssignees(): Promise<void> {
    this.loadingAssignees.set(true);
    this.assigneesLoadFailed.set(false);
    try {
      const people = await this.tasksService.getAssignees();
      const currentAssignee = this.task()?.assignee;
      if (
        currentAssignee &&
        !people.some(({ id }) => id === currentAssignee.id)
      ) {
        people.unshift(currentAssignee);
      }
      this.assignees.set(people.map(getTaskAssigneeOption));
    } catch {
      this.assigneesLoadFailed.set(true);
    } finally {
      this.loadingAssignees.set(false);
    }
  }

  protected assignToMe(): void {
    const userId = this.currentUserId();
    if (!userId || this.saving()) return;

    const assignee = this.taskForm.controls.assigneeId;
    assignee.setValue(userId);
    assignee.markAsDirty();
  }

  protected submitTask(): void {
    if (this.taskForm.invalid || this.saving()) return;

    this.submitted.emit(this.taskForm.getRawValue());
  }

  private createTaskForm(): FormGroup<ITaskForm> {
    return new FormGroup<ITaskForm>({
      title: createRequiredTextControl(200),
      body: new FormControl('', {
        nonNullable: true,
        validators: Validators.maxLength(20000),
      }),
      assigneeId: new FormControl('', {
        nonNullable: true,
        validators: Validators.required,
      }),
      isPrivate: new FormControl(false, { nonNullable: true }),
      priority: new FormControl<TTaskPriority>('low', {
        nonNullable: true,
        validators: Validators.required,
      }),
    });
  }
}
