import { Injectable, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  EPriority,
  ETaskStatus,
  type Prisma,
  Role,
} from '../../generated/prisma/client.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import type { CreateTaskDto } from './dto/create-task.dto.js';
import type { ListTasksDto } from './dto/list-tasks.dto.js';
import {
  getTaskCursorFilter,
  getTaskOrder,
  getTaskSearchFilter,
  getTaskVisibilityFilter,
} from './task-query.js';

const donePageSize = 50;
const closedTaskStatuses: ETaskStatus[] = [
  ETaskStatus.done,
  ETaskStatus.canceled,
];
const personFields = {
  id: true,
  name: true,
  surname: true,
  email: true,
} as const;
const taskPeople = {
  assignee: { select: personFields },
  createdBy: { select: personFields },
} as const;

export type TTaskAssignee = Prisma.UserGetPayload<{
  select: typeof personFields;
}>;
type TTask = Prisma.TaskGetPayload<{ include: typeof taskPeople }>;

interface ITaskCursor {
  afterId: string;
  afterDate: string;
  afterPriority: EPriority;
}

export interface ITaskPage {
  tasks: TTask[];
  nextCursor: ITaskCursor | null;
}

export interface ITaskSummary {
  counts: Record<ETaskStatus, number>;
  openCount: number;
  urgentOpenCount: number;
}

@Injectable()
export class TaskService {
  constructor(private readonly prismaService: PrismaService) {}

  async getTaskSummary(userId: string): Promise<ITaskSummary> {
    const groups = await this.prismaService.task.groupBy({
      by: ['status', 'priority'],
      where: { assigneeId: userId },
      _count: { _all: true },
    });
    const counts: ITaskSummary['counts'] = {
      new: 0,
      progress: 0,
      done: 0,
      canceled: 0,
    };
    let urgentOpenCount = 0;

    for (const { status, priority, _count } of groups) {
      counts[status] += _count._all;
      const open =
        status === ETaskStatus.new || status === ETaskStatus.progress;
      if (open && priority === EPriority.urgent) {
        urgentOpenCount += _count._all;
      }
    }

    return { counts, openCount: counts.new + counts.progress, urgentOpenCount };
  }

  async getTasks(query: ListTasksDto, userId: string): Promise<ITaskPage> {
    const paginated = query.status === ETaskStatus.done;
    const tasks = await this.prismaService.task.findMany({
      where: {
        assigneeId: query.assigneeIds ? { in: query.assigneeIds } : userId,
        status: query.status,
        AND: [
          getTaskVisibilityFilter(userId, query.relatedTasks),
          getTaskSearchFilter(query.search),
          paginated ? getTaskCursorFilter(query) : {},
        ],
      },
      orderBy: getTaskOrder(query),
      take: paginated ? donePageSize + 1 : undefined,
      include: taskPeople,
    });

    if (tasks.length <= donePageSize || !paginated) {
      return { tasks, nextCursor: null };
    }
    const lastTask = tasks[donePageSize - 1];
    return {
      tasks: tasks.slice(0, donePageSize),
      nextCursor: {
        afterId: lastTask.id,
        afterDate: lastTask.createdAt.toISOString(),
        afterPriority: lastTask.priority,
      },
    };
  }

  getAssignees(user: TSessionUser): Promise<TTaskAssignee[]> {
    return this.prismaService.user.findMany({
      where: this.getAssigneeFilter(user),
      orderBy: [{ name: 'asc' }, { surname: 'asc' }, { email: 'asc' }],
      select: personFields,
    });
  }

  getBoardAssignees(): Promise<TTaskAssignee[]> {
    return this.prismaService.user.findMany({
      orderBy: [{ name: 'asc' }, { surname: 'asc' }, { email: 'asc' }],
      select: personFields,
    });
  }

  async createTask(payload: CreateTaskDto, user: TSessionUser): Promise<void> {
    await this.validateAssignee(payload.assigneeId, user);
    const fields = this.getTaskFields(payload);
    await this.prismaService.task.create({
      data: { ...fields, body: fields.body ?? '', createdById: user.id },
    });
  }

  async updateTask(
    id: string,
    payload: CreateTaskDto,
    user: TSessionUser,
  ): Promise<void> {
    const owner = { id, createdById: user.id };
    const task = await this.prismaService.task.findFirst({
      where: owner,
      select: { assigneeId: true },
    });
    if (!task) throw new NotFoundException('Task not found');

    if (task.assigneeId !== payload.assigneeId) {
      await this.validateAssignee(payload.assigneeId, user);
    }

    const result = await this.prismaService.task.updateMany({
      where: { ...owner, assigneeId: task.assigneeId },
      data: this.getTaskFields(payload),
    });
    if (!result.count) throw new NotFoundException('Task not found');
  }

  async updateTaskStatus(
    id: string,
    userId: string,
    status: ETaskStatus,
  ): Promise<void> {
    const assignedTask = { id, assigneeId: userId };
    const result = await this.prismaService.task.updateMany({
      where: { ...assignedTask, status: { not: status } },
      data: {
        status,
        closedAt: closedTaskStatuses.includes(status) ? new Date() : null,
      },
    });
    if (result.count) return;

    const task = await this.prismaService.task.findFirst({
      where: assignedTask,
      select: { id: true },
    });
    if (!task) throw new NotFoundException('Task not found');
  }

  @Cron('0 5 1 * *', {
    name: 'closed_task_cleanup',
    timeZone: 'UTC',
    waitForCompletion: true,
  })
  async deleteExpiredClosedTasks(): Promise<void> {
    const cutoff = new Date();
    const month = cutoff.getUTCMonth();
    cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
    if (cutoff.getUTCMonth() !== month) cutoff.setUTCDate(0);

    await this.prismaService.task.deleteMany({
      where: {
        status: { in: closedTaskStatuses },
        closedAt: { lt: cutoff },
      },
    });
  }

  async deleteTask(id: string, userId: string): Promise<void> {
    const result = await this.prismaService.task.deleteMany({
      where: { id, createdById: userId },
    });
    if (!result.count) throw new NotFoundException('Task not found');
  }

  private async validateAssignee(
    assigneeId: string,
    user: TSessionUser,
  ): Promise<void> {
    const assignee = await this.prismaService.user.findFirst({
      where: {
        AND: [this.getAssigneeFilter(user), { id: assigneeId }],
      },
      select: { id: true },
    });
    if (!assignee) throw new NotFoundException('Assignee not found');
  }

  private getTaskFields(payload: CreateTaskDto): CreateTaskDto {
    return {
      title: payload.title.trim(),
      body: payload.body?.trim(),
      priority: payload.priority,
      assigneeId: payload.assigneeId,
      isPrivate: payload.isPrivate,
    };
  }

  private getAssigneeFilter(user: TSessionUser): Prisma.UserWhereInput {
    return {
      deactivatedAt: null,
      id: user.role === Role.admin ? undefined : user.id,
    };
  }
}
