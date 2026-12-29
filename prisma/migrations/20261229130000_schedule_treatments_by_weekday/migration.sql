BEGIN;

-- Close past reporting periods using the existing treatment data before changing its shape.
SELECT capture_patient_years();
DROP TRIGGER patient_half_year_before_treatment_change ON "treatment";

CREATE TYPE "EWeekDayIndex" AS ENUM ('1', '2', '3', '4', '5', '6', '7');

-- Discard schedules that use the old monthly-count format.
DELETE FROM "treatment";

ALTER TABLE "treatment"
    DROP COLUMN "treatments",
    DROP COLUMN "times_per_month",
    ADD COLUMN "treatment" "ETreatment" NOT NULL,
    ADD COLUMN "frequency" "EWeekDayIndex"[] NOT NULL,
    ADD CONSTRAINT "treatment_frequency_not_empty" CHECK (cardinality("frequency") > 0);

CREATE TABLE "_TreatmentTherapists" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_TreatmentTherapists_AB_pkey" PRIMARY KEY ("A", "B")
);

CREATE INDEX "_TreatmentTherapists_B_index" ON "_TreatmentTherapists"("B");

ALTER TABLE "_TreatmentTherapists"
    ADD CONSTRAINT "_TreatmentTherapists_A_fkey"
    FOREIGN KEY ("A") REFERENCES "treatment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT "_TreatmentTherapists_B_fkey"
    FOREIGN KEY ("B") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION capture_patient_years() RETURNS BOOLEAN
LANGUAGE plpgsql AS $$
DECLARE
    recorded_year INTEGER;
    current_year INTEGER;
BEGIN
    -- Assign changes in one transaction to the year in which it acquires the reporting lock.
    IF nullif(current_setting('portal.patient_snapshot_year', true), '') IS NOT NULL THEN
        RETURN false;
    END IF;

    PERFORM pg_advisory_xact_lock(183729, 1);
    current_year := extract(year FROM clock_timestamp() AT TIME ZONE 'Europe/Rome')::int;
    PERFORM set_config('portal.patient_snapshot_year', current_year::text, true);

    SELECT extract(year FROM max(snapshot_date))::int INTO recorded_year
    FROM patient_avtivity_snapshot
    WHERE extract(month FROM snapshot_date) = 12;

    IF recorded_year >= current_year THEN
        RETURN false;
    END IF;

    -- If several years elapsed without a change, they all share the same counts.
    WITH active_patients AS MATERIALIZED (
        SELECT id FROM patient WHERE status = 'active'
    ), treatment_counts AS (
        SELECT treatment.treatment, count(DISTINCT care."patientId")::int AS total
        FROM active_patients
        JOIN patient_care AS care ON care."patientId" = active_patients.id
        JOIN treatment ON treatment."patientCareId" = care.id
        GROUP BY treatment.treatment
    ), counts AS (
        SELECT
            (SELECT count(*)::int FROM active_patients) AS total,
            jsonb_object_agg(types.treatment, coalesce(treatment_counts.total, 0)) AS treatments
        FROM unnest(enum_range(NULL::"ETreatment")) AS types(treatment)
        LEFT JOIN treatment_counts USING (treatment)
    )
    INSERT INTO patient_avtivity_snapshot (snapshot_date, total, treatments)
    SELECT make_date(periods.year, 12, 31), counts.total, counts.treatments
    FROM generate_series(recorded_year, current_year - 1) AS periods(year)
    CROSS JOIN counts
    ON CONFLICT (snapshot_date) DO UPDATE
        SET total = excluded.total, treatments = excluded.treatments;

    INSERT INTO patient_avtivity_snapshot (snapshot_date) VALUES (make_date(current_year, 12, 31));
    RETURN true;
END;
$$;

CREATE TRIGGER patient_half_year_before_treatment_change
BEFORE INSERT OR UPDATE OF treatment, "patientCareId" OR DELETE ON "treatment"
FOR EACH STATEMENT EXECUTE FUNCTION capture_patient_years_before_change();

COMMIT;
