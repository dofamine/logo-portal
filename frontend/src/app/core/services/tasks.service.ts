import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type {
  ICreateTask,
  ITaskCursor,
  ITaskFilters,
  ITaskPage,
  ITaskPerson,
  ITaskSummary,
  TTaskStatus,
} from '../../pages/tasks/tasks.model';

@Injectable()
export class TasksService {
  constructor(private readonly http: HttpClient) {}

  getTaskSummary(): Observable<ITaskSummary> {
    return this.http.get<ITaskSummary>('/api/tasks/summary');
  }

  getTasks(
    status: TTaskStatus,
    filters: ITaskFilters,
    cursor: ITaskCursor | null,
    assigneeIds: string[],
  ): Observable<ITaskPage> {
    const { search, dateSort, prioritySort, relatedTasks } = filters;
    const params = {
      status,
      assigneeIds,
      relatedTasks,
      search: search.trim(),
      dateSort,
      ...(prioritySort ? { prioritySort } : {}),
      ...cursor,
    };
    return this.http.get<ITaskPage>('/api/tasks', { params });
  }

  getAssignees(): Promise<ITaskPerson[]> {
    return firstValueFrom(this.http.get<ITaskPerson[]>('/api/tasks/assignees'));
  }

  getBoardAssignees(): Promise<ITaskPerson[]> {
    return firstValueFrom(
      this.http.get<ITaskPerson[]>('/api/tasks/board-assignees'),
    );
  }

  createTask(payload: ICreateTask): Promise<void> {
    return firstValueFrom(this.http.post<void>('/api/tasks', payload));
  }

  updateTask(id: string, payload: ICreateTask): Promise<void> {
    return firstValueFrom(
      this.http.put<void>(`/api/tasks/${encodeURIComponent(id)}`, payload),
    );
  }

  updateTaskStatus(id: string, status: TTaskStatus): Promise<void> {
    return firstValueFrom(
      this.http.patch<void>(`/api/tasks/${encodeURIComponent(id)}/status`, {
        status,
      }),
    );
  }

  deleteTask(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/tasks/${encodeURIComponent(id)}`),
    );
  }
}
