import { Controller, Get } from '@nestjs/common';
import {
  type IActivePatientSummary,
  PatientStatisticsService,
} from './patient-statistics.service.js';
import type { IPatientYear } from './patient-year-counts.query.js';

@Controller('patients')
export class PatientStatisticsController {
  constructor(
    private readonly patientStatisticsService: PatientStatisticsService,
  ) {}

  @Get('active-summary')
  getActivePatientSummary(): Promise<IActivePatientSummary> {
    return this.patientStatisticsService.getActivePatientSummary();
  }

  @Get('statistics/active-history')
  getActivePatientHistory(): Promise<IPatientYear[]> {
    return this.patientStatisticsService.getActivePatientHistory();
  }

  @Get('statistics/created-history')
  getCreatedPatientHistory(): Promise<IPatientYear[]> {
    return this.patientStatisticsService.getPatientLifecycleHistory('created');
  }

  @Get('statistics/deactivated-history')
  getDeactivatedPatientHistory(): Promise<IPatientYear[]> {
    return this.patientStatisticsService.getPatientLifecycleHistory(
      'deactivated',
    );
  }
}
