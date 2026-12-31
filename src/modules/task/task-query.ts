import { BadRequestException } from '@nestjs/common';
import { EPriority, type Prisma } from '../../generated/prisma/client.js';
import type { ListTasksDto } from './dto/list-tasks.dto.js';

export function getTaskVisibilityFilter(
  userId: string,
  relatedTasks?: ListTasksDto['relatedTasks'],
): Pick<Prisma.TaskWhereInput, 'OR' | 'isPrivate'> {
  const related = [{ createdById: userId }, { assigneeId: userId }];
  if (!relatedTasks) return { OR: [{ isPrivate: false }, ...related] };
  if (relatedTasks === 'all') return { OR: related };

  return {
    isPrivate: relatedTasks === 'private',
    OR: related,
  };
}

export function getTaskSearchFilter(search?: string): Prisma.TaskWhereInput {
  const term = search?.trim();
  if (!term) return {};
  const text = {
    contains: term.replace(/[\\%_]/g, '\\$&'),
    mode: 'insensitive',
  } as const;
  return {
    OR: [
      { title: text },
      { body: text },
      { createdBy: { name: text } },
      { createdBy: { surname: text } },
      { createdBy: { email: text } },
    ],
  };
}

export function getTaskOrder(
  query: ListTasksDto,
): Prisma.TaskOrderByWithRelationInput[] {
  const dateSort = query.dateSort ?? 'desc';
  const dateOrder = [{ createdAt: dateSort }, { id: dateSort }];
  return query.prioritySort
    ? [{ priority: query.prioritySort }, ...dateOrder]
    : dateOrder;
}

export function getTaskCursorFilter(
  query: ListTasksDto,
): Prisma.TaskWhereInput {
  const { afterId, afterDate, afterPriority, prioritySort } = query;
  if (
    afterId === undefined &&
    afterDate === undefined &&
    afterPriority === undefined
  )
    return {};
  if (!afterId || !afterDate || (prioritySort && !afterPriority)) {
    throw new BadRequestException('Incomplete task cursor');
  }

  const createdAt = new Date(afterDate);
  if (Number.isNaN(createdAt.getTime())) {
    throw new BadRequestException('Invalid task cursor date');
  }
  const comparison = query.dateSort === 'asc' ? 'gt' : 'lt';
  const dateFilter: Prisma.TaskWhereInput = {
    OR: [
      { createdAt: { [comparison]: createdAt } },
      { createdAt, id: { [comparison]: afterId } },
    ],
  };
  if (!prioritySort || !afterPriority) return dateFilter;

  // PostgreSQL sorts priorities in enum declaration order, starting with urgent.
  const priorities = Object.values(EPriority);
  if (prioritySort === 'desc') priorities.reverse();
  const remaining = priorities.slice(priorities.indexOf(afterPriority) + 1);
  return {
    OR: [
      { priority: { in: remaining } },
      { priority: afterPriority, ...dateFilter },
    ],
  };
}
