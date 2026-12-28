BEGIN;

CREATE TYPE "ECalendarReminderOffset" AS ENUM ('weekBefore', 'dayBefore', 'hourBefore', 'fifteenMinutesBefore');

ALTER TABLE "calendar_events"
    ADD COLUMN "reminder_offsets" "ECalendarReminderOffset"[] DEFAULT ARRAY[]::"ECalendarReminderOffset"[];

-- Keep existing invitations from appearing as new alerts after the upgrade.
ALTER TABLE "calendar_event_guests" ADD COLUMN "invited_at" TIMESTAMP(3);
ALTER TABLE "calendar_event_guests" ALTER COLUMN "invited_at" SET DEFAULT CURRENT_TIMESTAMP;

COMMIT;
