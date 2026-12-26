import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface ITaskComment {
  id: string;
  body: string;
  authorId: string | null;
  authorName: string;
  updatedAt: string;
}

@Injectable()
export class TaskCommentsService {
  constructor(private readonly http: HttpClient) {}

  getTaskComments(taskId: string): Promise<ITaskComment[]> {
    return firstValueFrom(
      this.http.get<ITaskComment[]>(this.getCommentsUrl(taskId)),
    );
  }

  createTaskComment(taskId: string, body: string): Promise<void> {
    return firstValueFrom(
      this.http.post<void>(this.getCommentsUrl(taskId), { body }),
    );
  }

  updateTaskComment(
    taskId: string,
    commentId: string,
    body: string,
  ): Promise<void> {
    const url = `${this.getCommentsUrl(taskId)}/${encodeURIComponent(commentId)}`;
    return firstValueFrom(this.http.put<void>(url, { body }));
  }

  deleteTaskComment(taskId: string, commentId: string): Promise<void> {
    const url = `${this.getCommentsUrl(taskId)}/${encodeURIComponent(commentId)}`;
    return firstValueFrom(this.http.delete<void>(url));
  }

  private getCommentsUrl(taskId: string): string {
    return `/api/tasks/${encodeURIComponent(taskId)}/comments`;
  }
}
