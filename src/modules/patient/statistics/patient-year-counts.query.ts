import { Prisma } from '../../../generated/prisma/client.js';
import type { ETreatment } from '../../../generated/prisma/enums.js';

export type TPatientLifecycleEvent = 'created' | 'deactivated';

export interface IPatientYear {
  year: number;
  total: number;
  treatments: Partial<Record<ETreatment, number>>;
}

function getPatientYearSource(
  kind: 'active' | TPatientLifecycleEvent,
): Prisma.Sql {
  if (kind === 'active') {
    return Prisma.sql`
      SELECT id, current_year.year FROM patient CROSS JOIN current_year
      WHERE status = 'active'
    `;
  }

  const date =
    kind === 'created' ? Prisma.sql`created_at` : Prisma.sql`deactivated_at`;
  return Prisma.sql`
    SELECT id, extract(year FROM ${date} AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Rome')::int AS year
    FROM patient WHERE ${date} <= CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
  `;
}

export function getPatientYearCounts(
  prisma: Prisma.TransactionClient,
  kind: 'active' | TPatientLifecycleEvent,
): Promise<IPatientYear[]> {
  return prisma.$queryRaw<IPatientYear[]>`
    WITH current_year AS (
      SELECT extract(year FROM CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Rome')::int AS year
    ), patient_years AS MATERIALIZED (${getPatientYearSource(kind)}),
    totals AS (
      SELECT year, count(*)::int AS total FROM patient_years GROUP BY year
    ), treatment_counts AS (
      SELECT patient_years.year, types.treatment, count(DISTINCT patient_years.id)::int AS total
      FROM patient_years
      JOIN patient_care AS care ON care."patientId" = patient_years.id
      JOIN treatment ON treatment."patientCareId" = care.id
      CROSS JOIN LATERAL unnest(treatment.treatments) AS types(treatment)
      GROUP BY patient_years.year, types.treatment
    )
    SELECT periods.year, coalesce(totals.total, 0) AS total,
      jsonb_object_agg(types.treatment, coalesce(treatment_counts.total, 0)) AS treatments
    FROM current_year
    CROSS JOIN LATERAL generate_series(coalesce((SELECT min(year) FROM totals), current_year.year), current_year.year)
      AS periods(year)
    CROSS JOIN unnest(enum_range(NULL::"ETreatment")) AS types(treatment)
    LEFT JOIN totals ON totals.year = periods.year
    LEFT JOIN treatment_counts ON treatment_counts.year = periods.year AND treatment_counts.treatment = types.treatment
    GROUP BY periods.year, totals.total
    ORDER BY periods.year
  `;
}
