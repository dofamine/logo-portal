import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { ListTasksDto } from './dto/list-tasks.dto.js';
import { TaskService } from './task.service.js';

const creator = { id: 'creator', role: 'therapist' } as TSessionUser;
const assigneeId = 'assignee';
const taskId = 'task';
const payload = {
  title: 'Updated title',
  body: 'Updated instructions',
  priority: 'high',
  assigneeId,
} as const;

function createTaskService() {
  const task = {
    create: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  };
  const user = { findFirst: vi.fn() };
  const service = new TaskService({ task, user } as unknown as PrismaService);
  return { service, task, user };
}

describe('Task creation', () => {
  it.each([undefined, '', '   '])('accepts a blank body %j', async (body) => {
    const { service, task, user } = createTaskService();
    user.findFirst.mockResolvedValue({ id: creator.id });
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const taskPayload = await pipe.transform(
      { ...payload, body, assigneeId: creator.id },
      { type: 'body', metatype: CreateTaskDto },
    );

    await service.createTask(taskPayload, creator);

    expect(task.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        ...payload,
        body: '',
        assigneeId: creator.id,
        createdById: creator.id,
      },
    });
  });
});

describe('Task board assignee filter', () => {
  it.each([
    [{ assigneeIds: ['first', 'second'] }, { in: ['first', 'second'] }],
    [{ assigneeIds: 'first' }, { in: ['first'] }],
    [{}, creator.id],
  ])('filters by %j', async (params, assigneeFilter) => {
    const { service, task } = createTaskService();
    task.findMany.mockResolvedValue([]);
    const pipe = new ValidationPipe({ whitelist: true, transform: true });
    const query = await pipe.transform(
      { status: 'done', ...params },
      { type: 'query', metatype: ListTasksDto },
    );

    await service.getTasks(query, creator.id);

    expect(task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          assigneeId: assigneeFilter,
          AND: expect.arrayContaining([
            {
              OR: [
                { isPrivate: false },
                { createdById: creator.id },
                { assigneeId: creator.id },
              ],
            },
          ]),
        }),
      }),
    );
  });
});

describe('Task privacy', () => {
  it.each([
    ['all', {}],
    ['private', { isPrivate: true }],
    ['public', { isPrivate: false }],
  ])(
    'filters related tasks across selected boards (%s)',
    async (relatedTasks, privacy) => {
      const { service, task } = createTaskService();
      task.findMany.mockResolvedValue([]);
      const assigneeIds = [creator.id, assigneeId];
      const pipe = new ValidationPipe({ whitelist: true, transform: true });
      const query = await pipe.transform(
        { status: 'done', assigneeIds, relatedTasks },
        { type: 'query', metatype: ListTasksDto },
      );

      await service.getTasks(query, creator.id);

      expect(task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assigneeId: { in: assigneeIds },
            AND: expect.arrayContaining([
              {
                ...privacy,
                OR: [{ createdById: creator.id }, { assigneeId: creator.id }],
              },
            ]),
          }),
        }),
      );
    },
  );

  it.each([true, false])(
    'lets the creator set isPrivate to %s',
    async (isPrivate) => {
      const { service, task } = createTaskService();
      task.findFirst.mockResolvedValue({ assigneeId });
      task.updateMany.mockResolvedValue({ count: 1 });

      await service.updateTask(taskId, { ...payload, isPrivate }, creator);

      expect(task.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { ...payload, isPrivate } }),
      );
    },
  );

  it.each(['false', null])(
    'rejects a non-boolean privacy flag %j',
    async (isPrivate) => {
      const pipe = new ValidationPipe({ whitelist: true, transform: true });
      await expect(
        pipe.transform(
          { ...payload, isPrivate },
          { type: 'body', metatype: CreateTaskDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});

describe('Task creator permissions', () => {
  it('lets a creator edit an assigned task while keeping its assignee', async () => {
    const { service, task, user } = createTaskService();
    task.findFirst.mockResolvedValue({ assigneeId });
    task.updateMany.mockResolvedValue({ count: 1 });

    await service.updateTask(taskId, payload, creator);

    expect(task.findFirst).toHaveBeenCalledWith({
      where: { id: taskId, createdById: creator.id },
      select: { assigneeId: true },
    });
    expect(user.findFirst).not.toHaveBeenCalled();
    expect(task.updateMany).toHaveBeenCalledWith({
      where: { id: taskId, createdById: creator.id, assigneeId },
      data: payload,
    });
  });

  it('checks assignment permissions when the creator selects a different assignee', async () => {
    const { service, task, user } = createTaskService();
    task.findFirst.mockResolvedValue({ assigneeId });
    user.findFirst.mockResolvedValue(null);

    await expect(
      service.updateTask(taskId, { ...payload, assigneeId: 'other' }, creator),
    ).rejects.toThrow('Assignee not found');
    expect(task.updateMany).not.toHaveBeenCalled();
  });

  it('rejects edits from the assignee when someone else created the task', async () => {
    const { service, task } = createTaskService();
    task.findFirst.mockResolvedValue(null);

    await expect(
      service.updateTask(taskId, payload, { ...creator, id: assigneeId }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(task.updateMany).not.toHaveBeenCalled();
  });

  it('allows the creator to delete by task ID and creator ID', async () => {
    const { service, task } = createTaskService();
    task.deleteMany.mockResolvedValueOnce({ count: 1 });
    task.deleteMany.mockResolvedValueOnce({ count: 0 });

    await service.deleteTask(taskId, creator.id);
    expect(task.deleteMany).toHaveBeenCalledWith({
      where: { id: taskId, createdById: creator.id },
    });
    await expect(service.deleteTask(taskId, assigneeId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('Closed task retention', () => {
  const now = new Date('2026-12-01T05:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ['done', now],
    ['canceled', now],
    ['progress', null],
  ] as const)(
    'sets the closing date when moving to %s',
    async (status, closedAt) => {
      const { service, task } = createTaskService();
      task.updateMany.mockResolvedValue({ count: 1 });

      await service.updateTaskStatus(taskId, assigneeId, status);

      expect(task.updateMany).toHaveBeenCalledExactlyOnceWith({
        where: { id: taskId, assigneeId, status: { not: status } },
        data: { status, closedAt },
      });
    },
  );

  it('accepts a repeated status without moving the closing date', async () => {
    const { service, task } = createTaskService();
    task.updateMany.mockResolvedValue({ count: 0 });
    task.findFirst.mockResolvedValue({ id: taskId });

    await expect(
      service.updateTaskStatus(taskId, assigneeId, 'done'),
    ).resolves.toBeUndefined();
    expect(task.updateMany).toHaveBeenCalledTimes(1);
    expect(task.findFirst).toHaveBeenCalledWith({
      where: { id: taskId, assigneeId },
      select: { id: true },
    });
  });

  it('deletes only completed and canceled tasks closed more than one year ago', async () => {
    const { service, task } = createTaskService();
    task.deleteMany.mockResolvedValue({ count: 2 });

    await service.deleteExpiredClosedTasks();

    expect(task.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        status: { in: ['done', 'canceled'] },
        closedAt: { lt: new Date('2025-12-01T05:00:00Z') },
      },
    });
  });
});
