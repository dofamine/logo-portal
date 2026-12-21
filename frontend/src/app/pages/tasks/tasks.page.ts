import { CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { Component, computed, signal, viewChildren } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { UserService } from '../../core/services/user.service';
import { TaskColumnComponent } from './components/task-column/task-column.component';
import { TaskFormDialogComponent } from './components/task-form-dialog/task-form-dialog.component';
import { TaskDialogComponent } from './components/task-dialog/task-dialog.component';
import {
  type ICreateTask,
  type ITask,
  type ITaskMove,
  taskStatuses,
  type TTaskDialog,
  type TTaskStatus,
} from './tasks.model';
import { TasksService } from './tasks.service';

@Component({
  providers: [TasksService],
  imports: [
    CdkDropListGroup,
    CdkScrollable,
    TranslocoPipe,
    ButtonModule,
    TaskColumnComponent,
    TaskDialogComponent,
    TaskFormDialogComponent,
  ],
  templateUrl: './tasks.page.html',
  styleUrl: './tasks.page.css',
})
export class TasksPage {
  // Board and dialog state.
  protected readonly statuses = taskStatuses;
  protected readonly dialog = signal<TTaskDialog | null>(null);
  protected readonly savingTask = signal(false);
  protected readonly taskError = signal<string | null>(null);
  protected readonly currentUserId = computed(
    () => this.userService.currentUser()?.id,
  );
  private readonly columns = viewChildren(TaskColumnComponent);

  constructor(
    private readonly tasksService: TasksService,
    private readonly userService: UserService,
  ) {}

  protected openTaskForm(task: ITask | null = null): void {
    if (task && task.createdById !== this.currentUserId()) return;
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
      payload.assigneeId === this.currentUserId() ? ['new'] : [],
    );
  }

  protected async moveTask({ task, status }: ITaskMove): Promise<void> {
    if (task.status === status) return;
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
