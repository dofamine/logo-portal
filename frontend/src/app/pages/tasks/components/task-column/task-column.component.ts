import { getUniquePageItems } from '../../../../shared/utils/unique-page-items';
import { CdkDrag, type CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import {
  Component,
  DestroyRef,
  input,
  type OnChanges,
  OnInit,
  output,
  signal,
  type SimpleChanges,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import {
  catchError,
  EMPTY,
  finalize,
  type Observable,
  of,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import { LocalizedDatePipe } from '../../../../core/i18n/localized-date.pipe';
import { SortButtonComponent } from '../../../../shared/components/sort-button/sort-button.component';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar/user-avatar.component';
import { InfiniteScrollDirective } from '../../../../shared/directives/infinite-scroll.directive';
import { TaskPersonNamePipe } from '../../pipes/task-person-name.pipe';
import type {
  ITask,
  ITaskCursor,
  ITaskMove,
  ITaskPage,
  TRelatedTasks,
  TTaskSort,
  TTaskStatus,
} from '../../tasks.model';
import { TasksService } from '../../../../core/services/tasks.service';
import { TaskPriorityBadgeComponent } from '../task-priority-badge/task-priority-badge.component';

type TTaskRequest = 'search' | 'refresh' | 'page';

interface ITaskFilterForm {
  search: FormControl<string>;
  dateSort: FormControl<TTaskSort>;
  prioritySort: FormControl<TTaskSort | ''>;
}

@Component({
  selector: 'app-task-column',
  imports: [
    CdkDrag,
    CdkDropList,
    ReactiveFormsModule,
    TranslocoPipe,
    ButtonModule,
    TaskPriorityBadgeComponent,
    SortButtonComponent,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
    LocalizedDatePipe,
    InfiniteScrollDirective,
    UserAvatarComponent,
    TaskPersonNamePipe,
  ],
  templateUrl: './task-column.component.html',
  styleUrl: './task-column.component.css',
})
export class TaskColumnComponent implements OnInit, OnChanges {
  // Board inputs and actions.
  readonly status = input.required<TTaskStatus>();
  readonly assigneeIds = input.required<string[]>();
  readonly relatedTasks = input<TRelatedTasks | null>('all');
  readonly busy = input.required<boolean>();
  readonly currentUserId = input.required<string | undefined>();
  readonly editRequested = output<ITask>();
  readonly opened = output<ITask>();
  readonly moved = output<ITaskMove>();
  protected readonly taskDragStartDelay = { mouse: 0, touch: 300 };

  // Filters and page state.
  protected readonly filters = this.createTaskFilters();
  protected readonly tasks = signal<ITask[]>([]);
  protected readonly nextCursor = signal<ITaskCursor | null>(null);
  protected readonly loadingTasks = signal(false);
  protected readonly tasksLoadFailed = signal(false);
  private readonly viewport = viewChild(InfiniteScrollDirective);
  private readonly taskRequests = new Subject<TTaskRequest>();

  constructor(
    private readonly tasksService: TasksService,
    private readonly destroyRef: DestroyRef,
  ) {}

  ngOnInit(): void {
    this.taskRequests
      .pipe(
        switchMap((request) => this.getTaskPage(request)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((page) => this.setTaskPage(page));

    this.filters.controls.search.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.taskRequests.next('search'));
    this.clearFilters();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const filtersChanged = [
      changes['assigneeIds'],
      changes['relatedTasks'],
    ].some((change) => change && !change.firstChange);
    if (filtersChanged) this.refreshTasks();
  }

  refreshTasks(): void {
    this.taskRequests.next('refresh');
  }

  protected toggleDateSort(): void {
    const { dateSort, prioritySort } = this.filters.getRawValue();
    this.filters.patchValue({
      dateSort: prioritySort || dateSort === 'asc' ? 'desc' : 'asc',
      prioritySort: '',
    });
    this.refreshTasks();
  }

  protected togglePrioritySort(): void {
    const priority = this.filters.controls.prioritySort;
    priority.setValue(priority.value === 'asc' ? 'desc' : 'asc');
    this.refreshTasks();
  }

  protected clearFilters(): void {
    const status = this.status();
    this.filters.reset(
      {
        prioritySort: status === 'new' || status === 'progress' ? 'asc' : '',
      },
      { emitEvent: false },
    );
    this.refreshTasks();
  }

  protected dropTask(
    event: CdkDragDrop<TTaskStatus, TTaskStatus, ITask>,
  ): void {
    if (
      !event.isPointerOverContainer ||
      event.previousContainer === event.container ||
      event.item.data.assigneeId !== this.currentUserId() ||
      this.busy()
    ) {
      return;
    }
    this.moved.emit({ task: event.item.data, status: this.status() });
  }

  protected loadMoreTasks(): void {
    if (this.nextCursor() && !this.tasksLoadFailed()) this.loadTasks();
  }

  protected loadTasks(): void {
    if (!this.loadingTasks()) this.taskRequests.next('page');
  }

  private getTaskPage(request: TTaskRequest): Observable<ITaskPage> {
    if (request !== 'page') {
      this.viewport()?.reset();
      this.tasks.set([]);
      this.nextCursor.set(null);
    }
    this.tasksLoadFailed.set(false);
    const relatedTasks = this.relatedTasks();
    if (relatedTasks === null) return of({ tasks: [], nextCursor: null });

    this.loadingTasks.set(true);
    const start = request === 'search' ? timer(250) : of(0);
    return start.pipe(
      switchMap(() =>
        this.tasksService.getTasks(
          this.status(),
          { ...this.filters.getRawValue(), relatedTasks },
          this.nextCursor(),
          this.assigneeIds(),
        ),
      ),
      catchError(() => {
        this.tasksLoadFailed.set(true);
        return EMPTY;
      }),
      finalize(() => this.loadingTasks.set(false)),
    );
  }

  private setTaskPage(page: ITaskPage): void {
    this.tasks.update((tasks) => {
      const loaded = this.nextCursor() ? tasks : [];
      return [...loaded, ...getUniquePageItems(loaded, page.tasks)];
    });
    this.nextCursor.set(page.nextCursor);
  }

  private createTaskFilters(): FormGroup<ITaskFilterForm> {
    return new FormGroup<ITaskFilterForm>({
      search: new FormControl('', { nonNullable: true }),
      dateSort: new FormControl<TTaskSort>('desc', { nonNullable: true }),
      prioritySort: new FormControl<TTaskSort | ''>('', { nonNullable: true }),
    });
  }
}
