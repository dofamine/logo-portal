BEGIN;

ALTER TABLE "patient_file" DROP COLUMN "object_version_id";
ALTER TABLE "patient_file_modification" DROP COLUMN "version_id";

CREATE TABLE "patient_file_object_cleanup" (
    "object_key" TEXT NOT NULL,

    CONSTRAINT "patient_file_object_cleanup_pkey" PRIMARY KEY ("object_key")
);

COMMIT;
