BEGIN;

ALTER TABLE "tasks" ADD COLUMN "closed_at" TIMESTAMP(3);

UPDATE "tasks"
SET "closed_at" = "updated_at"
WHERE "status" IN ('done', 'canceled');

CREATE INDEX "tasks_status_closed_at_idx" ON "tasks"("status", "closed_at");

COMMIT;
