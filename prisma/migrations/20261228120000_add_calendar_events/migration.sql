-- CreateEnum
CREATE TYPE "ECalendarRepeat" AS ENUM ('none', 'daily', 'weekly');

-- CreateEnum
CREATE TYPE "ECalendarResponse" AS ENUM ('pending', 'confirmed', 'declined');

-- CreateTable
CREATE TABLE "calendar_events" (
    "id" TEXT NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "all_day" BOOLEAN NOT NULL,
    "repeat" "ECalendarRepeat" NOT NULL DEFAULT 'none',
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "occurrence_index" INTEGER,
    "series_id" TEXT,
    "organizer_id" TEXT NOT NULL,

    CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_event_guests" (
    "event_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "status" "ECalendarResponse" NOT NULL DEFAULT 'pending',

    CONSTRAINT "calendar_event_guests_pkey" PRIMARY KEY ("event_id","user_id")
);

-- CreateTable
CREATE TABLE "calendar_event_patients" (
    "event_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,

    CONSTRAINT "calendar_event_patients_pkey" PRIMARY KEY ("event_id","patient_id")
);

-- CreateIndex
CREATE INDEX "calendar_events_organizer_id_start_at_idx" ON "calendar_events"("organizer_id", "start_at");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_events_series_id_occurrence_index_key" ON "calendar_events"("series_id", "occurrence_index");

-- CreateIndex
CREATE INDEX "calendar_event_guests_user_id_status_idx" ON "calendar_event_guests"("user_id", "status");

-- CreateIndex
CREATE INDEX "calendar_event_patients_patient_id_idx" ON "calendar_event_patients"("patient_id");

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "calendar_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event_guests" ADD CONSTRAINT "calendar_event_guests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "calendar_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event_guests" ADD CONSTRAINT "calendar_event_guests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event_patients" ADD CONSTRAINT "calendar_event_patients_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "calendar_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_event_patients" ADD CONSTRAINT "calendar_event_patients_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

