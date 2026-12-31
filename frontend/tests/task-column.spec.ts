import '@angular/compiler';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskColumnComponent } from '../src/app/pages/tasks/components/task-column/task-column.component';
import type { ITaskPage } from '../src/app/pages/tasks/tasks.model';
import type { TasksService } from '../src/app/core/services/tasks.service';

describe('Done column requests', () => {
  let injector: EnvironmentInjector;
  let column: TaskColumnComponent;
  const getTasks = vi.fn<TasksService['getTasks']>();
  const cursor = {
    afterId: 'last',
    afterDate: '2026-12-01T00:00:00.000Z',
    afterPriority: 'high',
  } as const;

  beforeEach(() => {
    vi.useFakeTimers();
    getTasks.mockReset().mockImplementation(() => new Subject<ITaskPage>());
    injector = createEnvironmentInjector(
      [],
      null as unknown as EnvironmentInjector,
    );
    column = runInInjectionContext(
      injector,
      () =>
        new TaskColumnComponent(
          { getTasks } as unknown as TasksService,
          injector.get(DestroyRef),
        ),
    );
    Object.assign(column, {
      status: signal('done'),
      assigneeIds: signal(['current-user']),
    });
    column.ngOnInit();
  });

  afterEach(() => {
    injector.destroy();
    vi.useRealTimers();
  });

  it('cancels a pending search when refreshed and waits for scroll before paging', () => {
    const page = new Subject<ITaskPage>();
    getTasks.mockReturnValueOnce(page);
    column['filters'].controls.search.setValue('report');
    column.refreshTasks();
    page.next({ tasks: [], nextCursor: cursor });
    page.complete();
    vi.advanceTimersByTime(300);

    expect(getTasks).toHaveBeenCalledTimes(2);
    expect(getTasks).toHaveBeenLastCalledWith(
      'done',
      expect.objectContaining({ search: 'report' }),
      null,
      ['current-user'],
    );
    column['loadMoreTasks']();
    column['loadMoreTasks']();
    expect(getTasks).toHaveBeenCalledTimes(3);
    expect(getTasks).toHaveBeenLastCalledWith(
      'done',
      expect.anything(),
      cursor,
      ['current-user'],
    );
  });

  it('discards an old page when a sort change supersedes it', () => {
    const stale = new Subject<ITaskPage>();
    getTasks.mockReturnValueOnce(stale);
    column.refreshTasks();
    column['togglePrioritySort']();
    stale.next({ tasks: [], nextCursor: cursor });
    stale.complete();

    expect(column['nextCursor']()).toBeNull();
    expect(column['loadingTasks']()).toBe(true);
    expect(getTasks).toHaveBeenLastCalledWith(
      'done',
      expect.objectContaining({ prioritySort: 'asc' }),
      null,
      ['current-user'],
    );
  });

  it('starts on the first page when assignees are added and ignores old results', () => {
    getTasks.mockReturnValueOnce(of({ tasks: [], nextCursor: cursor }));
    column.refreshTasks();
    const stale = new Subject<ITaskPage>();
    getTasks.mockReturnValueOnce(stale);
    column['loadMoreTasks']();
    const assigneeIds = ['current-user', 'other-user'];
    Object.assign(column, { assigneeIds: signal(assigneeIds) });
    column.ngOnChanges({
      assigneeIds: {
        previousValue: ['current-user'],
        currentValue: assigneeIds,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    stale.next({ tasks: [], nextCursor: cursor });

    expect(column['nextCursor']()).toBeNull();
    expect(getTasks).toHaveBeenLastCalledWith(
      'done',
      expect.anything(),
      null,
      assigneeIds,
    );
  });

  it('clears paging when both privacy toggles are off and restarts when one is enabled', () => {
    getTasks.mockReturnValueOnce(of({ tasks: [], nextCursor: cursor }));
    column.refreshTasks();
    const stale = new Subject<ITaskPage>();
    getTasks.mockReturnValueOnce(stale);
    column['loadMoreTasks']();
    const relatedTasks = signal<'all' | 'private' | null>('all');
    Object.assign(column, { relatedTasks });

    relatedTasks.set(null);
    column.ngOnChanges({
      relatedTasks: {
        previousValue: 'all',
        currentValue: null,
        firstChange: false,
        isFirstChange: () => false,
      },
    });
    stale.next({ tasks: [], nextCursor: cursor });

    expect(column['nextCursor']()).toBeNull();
    expect(column['loadingTasks']()).toBe(false);
    expect(getTasks).toHaveBeenCalledTimes(3);

    relatedTasks.set('private');
    column.refreshTasks();
    expect(getTasks).toHaveBeenLastCalledWith(
      'done',
      expect.objectContaining({ relatedTasks: 'private' }),
      null,
      ['current-user'],
    );
  });
});
