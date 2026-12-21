import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import {
  type EPriority,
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
} from './task-query.js';

const donePageSize = 50;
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

@Injectable()
export class TaskService {
  constructor(private readonly prismaService: PrismaService) {}

  async getTasks(query: ListTasksDto, userId: string): Promise<ITaskPage> {
    const paginated = query.status === ETaskStatus.done;
    const tasks = await this.prismaService.task.findMany({
      where: {
        assigneeId: userId,
        status: query.status,
        AND: [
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

  async createTask(payload: CreateTaskDto, user: TSessionUser): Promise<void> {
    const fields = await this.getTaskFields(payload, user);
    await this.prismaService.task.create({
      data: { ...fields, createdById: user.id },
    });
  }

  async updateTask(
    id: string,
    payload: CreateTaskDto,
    user: TSessionUser,
  ): Promise<void> {
    const data = await this.getTaskFields(payload, user);
    const result = await this.prismaService.task.updateMany({
      where: { id, createdById: user.id, assigneeId: user.id },
      data,
    });
    if (!result.count) throw new NotFoundException('Task not found');
  }

  async updateTaskStatus(
    id: string,
    userId: string,
    status: ETaskStatus,
  ): Promise<void> {
    const result = await this.prismaService.task.updateMany({
      where: { id, assigneeId: userId },
      data: { status },
    });
    if (!result.count) throw new NotFoundException('Task not found');
  }

  async deleteTask(id: string, userId: string): Promise<void> {
    const result = await this.prismaService.task.deleteMany({
      where: { id, assigneeId: userId, createdById: userId },
    });
    if (!result.count) throw new NotFoundException('Task not found');
  }

  private async getTaskFields(
    payload: CreateTaskDto,
    user: TSessionUser,
  ): Promise<CreateTaskDto> {
    const assignee = await this.prismaService.user.findFirst({
      where: {
        AND: [this.getAssigneeFilter(user), { id: payload.assigneeId }],
      },
      select: { id: true },
    });
    if (!assignee) throw new NotFoundException('Assignee not found');

    return {
      title: payload.title.trim(),
      body: payload.body.trim(),
      priority: payload.priority,
      assigneeId: assignee.id,
    };
  }

  private getAssigneeFilter(user: TSessionUser): Prisma.UserWhereInput {
    return {
      deactivatedAt: null,
      id: user.role === Role.admin ? undefined : user.id,
    };
  }
}
