BEGIN;

ALTER TABLE "calendar_event_guests" ADD COLUMN "event_updated_at" TIMESTAMP(3);

CREATE INDEX "calendar_event_guests_user_id_event_updated_at_idx"
    ON "calendar_event_guests"("user_id", "event_updated_at");

COMMIT;
