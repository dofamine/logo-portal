CREATE TABLE "projected_workload_slots" (
    "id" TEXT NOT NULL,
    "weekday" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "treatment" "ETreatment" NOT NULL,
    "place" "ECalendarPlace" NOT NULL,
    "therapist_id" TEXT NOT NULL,

    CONSTRAINT "projected_workload_slots_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "projected_workload_slots_weekday_check" CHECK ("weekday" BETWEEN 1 AND 7),
    CONSTRAINT "projected_workload_slots_place_check" CHECK ("place" IN ('room1', 'room2', 'room3', 'room4', 'room5')),
    CONSTRAINT "projected_workload_slots_time_check" CHECK (
        "start_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "end_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        AND "start_time" < "end_time"
    ),
    CONSTRAINT "projected_workload_slots_therapist_id_fkey" FOREIGN KEY ("therapist_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "projected_workload_patients" (
    "slot_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,

    CONSTRAINT "projected_workload_patients_pkey" PRIMARY KEY ("slot_id", "patient_id"),
    CONSTRAINT "projected_workload_patients_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "projected_workload_slots"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "projected_workload_patients_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "projected_workload_slots_weekday_start_time_idx" ON "projected_workload_slots"("weekday", "start_time");
CREATE INDEX "projected_workload_slots_therapist_id_idx" ON "projected_workload_slots"("therapist_id");
CREATE INDEX "projected_workload_patients_patient_id_idx" ON "projected_workload_patients"("patient_id");
