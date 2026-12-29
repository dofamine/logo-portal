BEGIN;

ALTER TABLE "calendar_event_guests"
    ADD COLUMN "accepted_at" TIMESTAMP(3),
    ADD COLUMN "follows_series" BOOLEAN NOT NULL DEFAULT false;

UPDATE "calendar_event_guests" AS guest
SET "follows_series" = true
FROM "calendar_events" AS occurrence
JOIN "calendar_event_guests" AS series_guest ON series_guest."event_id" = occurrence."series_id"
WHERE guest."event_id" = occurrence."id"
  AND guest."user_id" = series_guest."user_id"
  AND guest."invited_at" IS NOT DISTINCT FROM series_guest."invited_at";

CREATE INDEX "calendar_event_guests_accepted_at_idx" ON "calendar_event_guests"("accepted_at");

COMMIT;
