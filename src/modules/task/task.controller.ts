import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { SessionUser } from '../../core/decorators/session-user.decorator.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { ListTasksDto } from './dto/list-tasks.dto.js';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto.js';
import {
  type ITaskPage,
  type ITaskSummary,
  TaskService,
  type TTaskAssignee,
} from './task.service.js';

@Controller('tasks')
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  @Get()
  getTasks(
    @Query() query: ListTasksDto,
    @SessionUser() user: TSessionUser,
  ): Promise<ITaskPage> {
    return this.taskService.getTasks(query, user.id);
  }

  @Get('assignees')
  getAssignees(@SessionUser() user: TSessionUser): Promise<TTaskAssignee[]> {
    return this.taskService.getAssignees(user);
  }

  @Get('board-assignees')
  getBoardAssignees(): Promise<TTaskAssignee[]> {
    return this.taskService.getBoardAssignees();
  }

  @Get('summary')
  getTaskSummary(@SessionUser() user: TSessionUser): Promise<ITaskSummary> {
    return this.taskService.getTaskSummary(user.id);
  }

  @Post()
  createTask(
    @Body() payload: CreateTaskDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskService.createTask(payload, user);
  }

  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateTask(
    @Param('id') id: string,
    @Body() payload: CreateTaskDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskService.updateTask(id, payload, user);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateTaskStatus(
    @Param('id') id: string,
    @Body() payload: UpdateTaskStatusDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskService.updateTaskStatus(id, user.id, payload.status);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteTask(
    @Param('id') id: string,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.taskService.deleteTask(id, user.id);
  }
}
