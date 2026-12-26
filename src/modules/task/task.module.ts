import { Module } from '@nestjs/common';
import { TaskCommentController } from './task-comment.controller.js';
import { TaskCommentService } from './task-comment.service.js';
import { TaskController } from './task.controller.js';
import { TaskService } from './task.service.js';

@Module({
  controllers: [TaskController, TaskCommentController],
  providers: [TaskService, TaskCommentService],
})
export class TaskModule {}
