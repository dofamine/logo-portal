import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/configs/prisma/prisma.service.js';
import { capturePatientYears } from '../patient-reporting-snapshot.js';
import { ETreatment } from '../../../generated/prisma/enums.js';
import {
  getPatientYearCounts,
  type IPatientYear,
  type TPatientLifecycleEvent,
} from './patient-year-counts.query.js';

export interface IActivePatientSummary {
  total: number;
  treatments: { treatment: ETreatment; count: number }[];
}

interface IRecordedPatientYear {
  year: number;
  total: number | null;
  treatments: IPatientYear['treatments'] | null;
}

@Injectable()
export class PatientStatisticsService {
  constructor(private readonly prismaService: PrismaService) {}

  async getActivePatientSummary(): Promise<IActivePatientSummary> {
    const [{ total, treatments }] = await getPatientYearCounts(
      this.prismaService,
      'active',
    );
    return {
      total,
      treatments: Object.values(ETreatment).map((treatment) => ({
        treatment,
        count: treatments[treatment] ?? 0,
      })),
    };
  }

  getActivePatientHistory(): Promise<IPatientYear[]> {
    return this.prismaService.$transaction(async (prisma) => {
      await capturePatientYears(prisma);

      const [years, [current]] = await Promise.all([
        prisma.$queryRaw<IRecordedPatientYear[]>`
          SELECT extract(year FROM snapshot_date)::int AS year, total, treatments
          FROM patient_avtivity_snapshot
          WHERE extract(month FROM snapshot_date) = 12
          ORDER BY snapshot_date
        `,
        getPatientYearCounts(prisma, 'active'),
      ]);

      return years.map(({ year, total, treatments }) => ({
        year,
        total: total ?? current.total,
        treatments: total === null ? current.treatments : (treatments ?? {}),
      }));
    });
  }

  getPatientLifecycleHistory(
    event: TPatientLifecycleEvent,
  ): Promise<IPatientYear[]> {
    return getPatientYearCounts(this.prismaService, event);
  }
}
