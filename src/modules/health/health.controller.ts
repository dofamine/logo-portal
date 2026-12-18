import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  PrismaHealthIndicator,
  type HealthCheckResult,
  type HealthIndicatorResult,
} from '@nestjs/terminus';
import { PrismaService } from '../../core/configs/prisma/prisma.service.js';
import { Public } from '../../core/decorators/public.decorator.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly healthCheckService: HealthCheckService,
    private readonly prismaHealthIndicator: PrismaHealthIndicator,
    private readonly prismaService: PrismaService,
  ) {}

  @Get()
  @Public()
  @HealthCheck()
  getHealth(): Promise<HealthCheckResult> {
    return this.healthCheckService.check([() => this.getDatabaseHealth()]);
  }

  private async getDatabaseHealth(): Promise<HealthIndicatorResult> {
    const { database } = await this.prismaHealthIndicator.pingCheck(
      'database',
      this.prismaService,
    );

    return { database: { status: database.status } };
  }
}
