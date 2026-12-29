import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import type { SaveTaskCommentDto } from './dto/save-task-comment.dto.js';
import { getTaskVisibilityFilter } from './task-query.js';

const commentFields = {
  id: true,
  body: true,
  authorId: true,
  authorName: true,
  updatedAt: true,
} as const;

export type TTaskComment = Prisma.TaskCommentGetPayload<{
  select: typeof commentFields;
}>;

@Injectable()
export class TaskCommentService {
  constructor(private readonly prismaService: PrismaService) {}

  async getTaskComments(
    taskId: string,
    userId: string,
  ): Promise<TTaskComment[]> {
    const task = await this.prismaService.task.findUnique({
      where: { id: taskId, ...getTaskVisibilityFilter(userId) },
      select: {
        comments: {
          select: commentFields,
          orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        },
      },
    });
    if (!task) throw new NotFoundException('Task not found');
    return task.comments;
  }

  async createTaskComment(
    taskId: string,
    payload: SaveTaskCommentDto,
    user: TSessionUser,
  ): Promise<void> {
    try {
      await this.prismaService.taskComment.create({
        data: {
          body: payload.body.trim(),
          authorName: `${user.name} ${user.surname}`.trim() || user.email,
          task: {
            connect: { id: taskId, ...getTaskVisibilityFilter(user.id) },
          },
          author: { connect: { id: user.id } },
        },
        select: { id: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Task or author not found');
      }
      throw error;
    }
  }

  async updateTaskComment(
    taskId: string,
    commentId: string,
    payload: SaveTaskCommentDto,
    authorId: string,
  ): Promise<void> {
    const result = await this.prismaService.taskComment.updateMany({
      where: {
        taskId,
        id: commentId,
        authorId,
        task: getTaskVisibilityFilter(authorId),
      },
      data: { body: payload.body.trim() },
    });
    if (!result.count) throw new NotFoundException('Comment not found');
  }

  async deleteTaskComment(
    taskId: string,
    commentId: string,
    authorId: string,
  ): Promise<void> {
    const result = await this.prismaService.taskComment.deleteMany({
      where: {
        taskId,
        id: commentId,
        authorId,
        task: getTaskVisibilityFilter(authorId),
      },
    });
    if (!result.count) throw new NotFoundException('Comment not found');
  }
}
