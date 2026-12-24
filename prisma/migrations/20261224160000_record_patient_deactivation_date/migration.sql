BEGIN;

ALTER TABLE patient ADD COLUMN deactivated_at TIMESTAMP(3);

-- Retention dates created by the original migration represent its run time.
DO $$
BEGIN
    IF to_regclass('_prisma_migrations') IS NULL THEN
        RETURN;
    END IF;

    UPDATE patient
    SET deactivated_at = scheduled_deletion_at - interval '10 years'
    WHERE status = 'deactivated'
      AND scheduled_deletion_at IS NOT NULL
      AND NOT EXISTS (
          SELECT 1
          FROM _prisma_migrations AS migration
          WHERE migration.migration_name = '20261223120000_schedule_patient_deletion'
            AND migration.rolled_back_at IS NULL
            AND (scheduled_deletion_at - interval '10 years')
                BETWEEN date_trunc('milliseconds', migration.started_at AT TIME ZONE 'UTC')
                    AND (migration.finished_at AT TIME ZONE 'UTC')
      );
END;
$$;

COMMIT;
