BEGIN;

SELECT pg_advisory_xact_lock(183729, 1);

ALTER TABLE patient_half_year RENAME TO patient_avtivity_snapshot;
ALTER TABLE patient_avtivity_snapshot RENAME CONSTRAINT patient_half_year_pkey
    TO patient_avtivity_snapshot_pkey;

CREATE OR REPLACE FUNCTION capture_patient_half_years() RETURNS BOOLEAN
LANGUAGE plpgsql AS $$
DECLARE
    recorded_half DATE;
    current_half DATE;
BEGIN
    -- Assign all changes in a transaction to the half in which it acquires the reporting lock.
    IF nullif(current_setting('portal.patient_half_year', true), '') IS NOT NULL THEN
        RETURN false;
    END IF;

    PERFORM pg_advisory_xact_lock(183729, 1);
    current_half := patient_half_year_start(clock_timestamp());
    PERFORM set_config('portal.patient_half_year', current_half::text, true);

    SELECT max(half_start) INTO recorded_half FROM patient_avtivity_snapshot;
    IF recorded_half >= current_half THEN
        RETURN false;
    END IF;

    -- If several halves elapsed without a change, they all share the same counts.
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
    INSERT INTO patient_avtivity_snapshot (half_start, total, treatments)
    SELECT periods.half_start::date, counts.total, counts.treatments
    FROM generate_series(recorded_half::timestamp, current_half - interval '6 months', interval '6 months')
        AS periods(half_start)
    CROSS JOIN counts
    ON CONFLICT (half_start) DO UPDATE
        SET total = excluded.total, treatments = excluded.treatments;

    INSERT INTO patient_avtivity_snapshot (half_start) VALUES (current_half);
    RETURN true;
END;
$$;

COMMIT;
