BEGIN;

CREATE TYPE "ECalendarPlace" AS ENUM ('room1', 'room2', 'room3', 'room4', 'room5', 'online', 'outOfStudio');

ALTER TABLE "calendar_events"
    ADD COLUMN "place" "ECalendarPlace",
    ADD CONSTRAINT "calendar_events_place_for_therapy"
        CHECK ("place" IS NULL OR "event_type" = 'therapy');

COMMIT;
