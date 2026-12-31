import { Module } from '@nestjs/common';
import { ProjectedWorkloadController } from './projected-workload.controller.js';
import { ProjectedWorkloadService } from './projected-workload.service.js';

@Module({
  controllers: [ProjectedWorkloadController],
  providers: [ProjectedWorkloadService],
})
export class ProjectedWorkloadModule {}
