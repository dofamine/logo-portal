import { EPriority, ETaskStatus } from '@prisma-shared/enums';

export type TTaskStatus = ETaskStatus;
export type TTaskPriority = EPriority;
export type TTaskSort = 'asc' | 'desc';
export type TRelatedTasks = 'all' | 'private' | 'public';

export const taskStatuses = Object.values(ETaskStatus);
export const taskStatusOptions = taskStatuses.map((value) => ({
  value,
  label: 'tasks.' + value,
}));
export const taskPriorityOptions = Object.values(EPriority)
  .reverse()
  .map((value) => ({
    value,
    label: 'tasks.' + value,
  }));

export type TTaskDialog =
  { mode: 'preview'; task: ITask } | { mode: 'form'; task: ITask | null };

export interface ITaskPerson {
  id: string;
  name: string;
  surname: string;
  email: string;
}

export interface ICreateTask {
  title: string;
  body: string;
  assigneeId: string;
  priority: TTaskPriority;
  isPrivate: boolean;
}

export interface ITask extends ICreateTask {
  id: string;
  status: TTaskStatus;
  createdById: string | null;
  createdBy: ITaskPerson | null;
  assignee: ITaskPerson;
  createdAt: string;
  updatedAt: string;
}

export interface ITaskFilters {
  search: string;
  dateSort: TTaskSort;
  prioritySort: TTaskSort | '';
  relatedTasks: TRelatedTasks;
}

export interface ITaskCursor {
  afterId: string;
  afterDate: string;
  afterPriority: TTaskPriority;
}

export interface ITaskPage {
  tasks: ITask[];
  nextCursor: ITaskCursor | null;
}

export interface ITaskSummary {
  counts: Record<TTaskStatus, number>;
  openCount: number;
  urgentOpenCount: number;
}

export interface ITaskMove {
  task: ITask;
  status: TTaskStatus;
}
