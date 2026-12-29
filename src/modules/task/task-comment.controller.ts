import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { SessionUser } from '../../core/decorators/session-user.decorator.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import { SaveTaskCommentDto } from './dto/save-task-comment.dto.js';
import {
  TaskCommentService,
  type TTaskComment,
} from './task-comment.service.js';

@Controller('tasks/:taskId/comments')
export class TaskCommentController {
  constructor(private readonly taskCommentService: TaskCommentService) {}

  @Get()
  getTaskComments(
    @Param('taskId') taskId: string,
    @SessionUser() user: TSessionUser,
  ): Promise<TTaskComment[]> {
    return this.taskCommentService.getTaskComments(taskId, user.id);
  }

  @Post()
  createTaskComment(
    @Param('taskId') taskId: string,
    @Body() payload: SaveTaskCommentDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskCommentService.createTaskComment(taskId, payload, user);
  }

  @Put(':commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateTaskComment(
    @Param('taskId') taskId: string,
    @Param('commentId') commentId: string,
    @Body() payload: SaveTaskCommentDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskCommentService.updateTaskComment(
      taskId,
      commentId,
      payload,
      user.id,
    );
  }

  @Delete(':commentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteTaskComment(
    @Param('taskId') taskId: string,
    @Param('commentId') commentId: string,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskCommentService.deleteTaskComment(
      taskId,
      commentId,
      user.id,
    );
  }
}
