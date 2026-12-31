import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import {
  Component,
  computed,
  type OnInit,
  signal,
  type Signal,
  viewChildren,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { MultiSelectModule } from 'primeng/multiselect';
import { ToggleButtonModule } from 'primeng/togglebutton';
import { MultiselectActionsComponent } from '../../shared/components/multiselect-actions/multiselect-actions.component';
import { map } from 'rxjs';
import { LanguageService } from '../../core/i18n/language.service';
import { TasksService } from '../../core/services/tasks.service';
import { UserService } from '../../core/services/user.service';
import { TaskColumnComponent } from './components/task-column/task-column.component';
import { TaskFormDialogComponent } from './components/task-form-dialog/task-form-dialog.component';
import { TaskDialogComponent } from './components/task-dialog/task-dialog.component';
import { getTaskAssigneeOption } from './task-person';
import {
  type ICreateTask,
  type ITask,
  type ITaskMove,
  type ITaskPerson,
  taskStatuses,
  type TRelatedTasks,
  type TTaskDialog,
  type TTaskStatus,
} from './tasks.model';

@Component({
  providers: [TasksService],
  imports: [
    CdkDropListGroup,
    CdkScrollable,
    TranslocoPipe,
    ButtonModule,
    ReactiveFormsModule,
    MultiSelectModule,
    ToggleButtonModule,
    MultiselectActionsComponent,
    TaskColumnComponent,
    TaskDialogComponent,
    TaskFormDialogComponent,
  ],
  templateUrl: './tasks.page.html',
  styleUrl: './tasks.page.css',
})
export class TasksPage implements OnInit {
  // Assignee filter state.
  protected readonly assigneeControl = new FormControl<string[]>([]);
  protected readonly selectedAssigneeIds = this.getSelectedAssigneeIds();
  protected readonly assigneeOptions = computed(() =>
    this.getAssigneeOptions(),
  );
  protected readonly loadingAssignees = signal(false);
  protected readonly assigneesLoadFailed = signal(false);

  // Privacy filters for tasks involving the current user.
  protected readonly showPrivate = new FormControl(true, { nonNullable: true });
  protected readonly showPublic = new FormControl(true, { nonNullable: true });
  protected readonly relatedTasks = computed(() => this.getRelatedTasks());
  // Board and dialog state.
  protected readonly statuses = taskStatuses;
  protected readonly dialog = signal<TTaskDialog | null>(null);
  protected readonly savingTask = signal(false);
  protected readonly taskError = signal<string | null>(null);
  protected readonly currentUserId = computed(
    () => this.userService.currentUser()?.id,
  );
  private readonly privateVisible = toSignal(this.showPrivate.valueChanges, {
    initialValue: true,
  });
  private readonly publicVisible = toSignal(this.showPublic.valueChanges, {
    initialValue: true,
  });
  private readonly assignees = signal<ITaskPerson[]>([]);
  private readonly columns = viewChildren(TaskColumnComponent);

  constructor(
    private readonly tasksService: TasksService,
    private readonly userService: UserService,
    private readonly languageService: LanguageService,
  ) {}

  ngOnInit(): void {
    const userId = this.currentUserId();
    this.assigneeControl.setValue(userId ? [userId] : []);
    void this.loadAssignees();
  }

  protected async loadAssignees(): Promise<void> {
    this.loadingAssignees.set(true);
    this.assigneesLoadFailed.set(false);
    try {
      this.assignees.set(await this.tasksService.getBoardAssignees());
    } catch {
      this.assigneesLoadFailed.set(true);
    } finally {
      this.loadingAssignees.set(false);
    }
  }

  protected openTaskForm(task: ITask | null = null): void {
    if (task && !this.canManageTask(task)) return;
    this.taskError.set(null);
    this.dialog.set({ mode: 'form', task });
  }

  protected openTask(task: ITask): void {
    this.taskError.set(null);
    this.dialog.set({ mode: 'preview', task });
  }

  protected closeTaskDialog(): void {
    if (this.savingTask()) return;
    this.dialog.set(null);
    this.taskError.set(null);
  }

  protected submitTask(
    task: ITask | null,
    payload: ICreateTask,
  ): Promise<void> {
    if (task) {
      return this.saveTask(
        () => this.tasksService.updateTask(task.id, payload),
        [task.status],
      );
    }

    return this.saveTask(
      () => this.tasksService.createTask(payload),
      this.selectedAssigneeIds().includes(payload.assigneeId) ? ['new'] : [],
    );
  }

  protected async moveTask({ task, status }: ITaskMove): Promise<void> {
    if (task.status === status || task.assigneeId !== this.currentUserId()) {
      return;
    }
    await this.saveTask(
      () => this.tasksService.updateTaskStatus(task.id, status),
      [task.status, status],
    );
  }

  protected deleteTask(task: ITask): Promise<void> {
    return this.saveTask(
      () => this.tasksService.deleteTask(task.id),
      [task.status],
    );
  }

  protected canManageTask(task: ITask): boolean {
    return task.createdById === this.currentUserId();
  }

  private getSelectedAssigneeIds(): Signal<string[]> {
    const selection = this.assigneeControl.valueChanges.pipe(
      map((ids) => ids ?? []),
    );
    return toSignal(selection, { initialValue: [] });
  }

  private getRelatedTasks(): TRelatedTasks | null {
    const showPrivate = this.privateVisible();
    const showPublic = this.publicVisible();
    if (showPrivate && showPublic) return 'all';
    if (showPrivate) return 'private';
    if (showPublic) return 'public';
    return null;
  }

  private getAssigneeOptions(): {
    id: string;
    displayName: string;
    label: string;
  }[] {
    const people = this.assignees();
    const user = this.userService.currentUser();
    const options = people
      .filter(({ id }) => id !== user?.id)
      .map(getTaskAssigneeOption)
      .map((option) => ({ ...option, label: option.displayName }));
    if (!user) return options;

    const ownAssignee = people.find(({ id }) => id === user.id);
    const ownOption = getTaskAssigneeOption(
      ownAssignee ?? { ...user, surname: '' },
    );
    return [
      { ...ownOption, label: this.languageService.translate('tasks.myBoard') },
      ...options,
    ];
  }

  private async saveTask(
    action: () => Promise<void>,
    refresh: TTaskStatus[],
  ): Promise<void> {
    if (this.savingTask()) return;
    this.savingTask.set(true);
    this.taskError.set(null);
    try {
      await action();
      this.dialog.set(null);
      for (const column of this.columns()) {
        if (refresh.includes(column.status())) column.refreshTasks();
      }
    } catch {
      this.taskError.set('tasks.saveFailed');
    } finally {
      this.savingTask.set(false);
    }
  }
}
