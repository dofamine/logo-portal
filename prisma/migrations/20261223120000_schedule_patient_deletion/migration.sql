BEGIN;

ALTER TABLE "patient"
    ADD COLUMN "scheduled_deletion_at" TIMESTAMP(3);

UPDATE "patient"
SET "scheduled_deletion_at" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + INTERVAL '10 years'
WHERE "status" = 'deactivated';

CREATE INDEX "patient_status_scheduled_deletion_at_idx" ON "patient" ("status", "scheduled_deletion_at");

ALTER TABLE "patient_file"
    DROP CONSTRAINT "patient_file_patientId_fkey",
    ALTER COLUMN "patientId" DROP NOT NULL,
    ADD CONSTRAINT "patient_file_patientId_fkey"
        FOREIGN KEY ("patientId") REFERENCES "patient" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
