BEGIN;

CREATE TYPE "EPatientFileType" AS ENUM ('personal', 'medical');

ALTER TABLE "patient_file"
ADD COLUMN "type" "EPatientFileType" NOT NULL DEFAULT 'personal';

COMMIT;
