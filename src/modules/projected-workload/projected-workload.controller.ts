import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Roles } from '../../core/decorators/roles.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import type {
  IProjectedWorkloadOptions,
  IProjectedWorkloadSlot,
} from '../../shared/scheduling/projected-workload.contract.js';
import {
  ProjectedWorkloadDayDto,
  ProjectedWorkloadDto,
} from './dto/projected-workload.dto.js';
import { ProjectedWorkloadService } from './projected-workload.service.js';

@Controller('projected-workload')
@Roles([Role.admin])
export class ProjectedWorkloadController {
  constructor(
    private readonly projectedWorkloadService: ProjectedWorkloadService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  getSlots(
    @Query() query: ProjectedWorkloadDayDto,
  ): Promise<IProjectedWorkloadSlot[]> {
    return this.projectedWorkloadService.getSlots(query.weekday);
  }

  @Get('options')
  @Header('Cache-Control', 'no-store')
  getOptions(): Promise<IProjectedWorkloadOptions> {
    return this.projectedWorkloadService.getOptions();
  }

  @Post()
  createSlot(@Body() request: ProjectedWorkloadDto): Promise<void> {
    return this.projectedWorkloadService.createSlot(request);
  }

  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateSlot(
    @Param('id') id: string,
    @Body() request: ProjectedWorkloadDto,
  ): Promise<void> {
    return this.projectedWorkloadService.updateSlot(id, request);
  }
}
