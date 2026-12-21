import { NotFoundException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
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
    findMany: vi.fn(),
    findFirst: vi.fn(),
    updateMany: vi.fn(),
    deleteMany: vi.fn(),
  };
  const user = { findFirst: vi.fn() };
  const service = new TaskService({ task, user } as unknown as PrismaService);
  return { service, task, user };
}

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
        where: expect.objectContaining({ assigneeId: assigneeFilter }),
      }),
    );
  });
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
