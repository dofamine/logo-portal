CREATE TYPE "ECalendarEventType" AS ENUM ('meeting', 'therapy');

ALTER TABLE "calendar_events"
    ADD COLUMN "event_type" "ECalendarEventType" NOT NULL DEFAULT 'meeting',
    ADD COLUMN "treatment" "ETreatment",
    ADD CONSTRAINT "calendar_events_type_treatment_check" CHECK (
        ("event_type" = 'therapy' AND "treatment" IS NOT NULL)
        OR ("event_type" = 'meeting' AND "treatment" IS NULL)
    );
