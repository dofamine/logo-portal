BEGIN;

SELECT pg_advisory_xact_lock(183729, 1);

ALTER TABLE patient_avtivity_snapshot RENAME COLUMN half_start TO snapshot_date;

-- Use each closed period's end date and extend the open period to December 31.
UPDATE patient_avtivity_snapshot
SET snapshot_date = (
    snapshot_date + CASE
        WHEN total IS NULL AND extract(month FROM snapshot_date) = 1 THEN interval '1 year'
        ELSE interval '6 months'
    END - interval '1 day'
)::date;

ALTER FUNCTION capture_patient_half_years() RENAME TO capture_patient_years;
ALTER FUNCTION capture_patient_half_years_before_change() RENAME TO capture_patient_years_before_change;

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
        SELECT types.treatment, count(DISTINCT care."patientId")::int AS total
        FROM active_patients
        JOIN patient_care AS care ON care."patientId" = active_patients.id
        JOIN treatment ON treatment."patientCareId" = care.id
        CROSS JOIN LATERAL unnest(treatment.treatments) AS types(treatment)
        GROUP BY types.treatment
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

CREATE OR REPLACE FUNCTION capture_patient_years_before_change() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM capture_patient_years();
    RETURN NULL;
END;
$$;

DROP FUNCTION patient_half_year_start(TIMESTAMPTZ);

SELECT capture_patient_years();

COMMIT;
