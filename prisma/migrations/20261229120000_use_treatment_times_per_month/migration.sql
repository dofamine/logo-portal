BEGIN;

ALTER TABLE "treatment" ADD COLUMN "times_per_month" SMALLINT;

-- Preserve explicit monthly counts without estimating from other schedules.
UPDATE "treatment"
SET "times_per_month" = CASE
    WHEN lower(trim("frequency")) IN ('monthly', 'mensile') THEN 1
    ELSE COALESCE(
        (regexp_match(
            "frequency",
            '^[[:space:]]*0*([0-9]|1[0-9]|20)([[:space:]]*([/][[:space:]]*month|(?:times[[:space:]]+)?per[[:space:]]+month|(?:volte?[[:space:]]+)?al[[:space:]]+mese))?[[:space:]]*$',
            'i'
        ))[1]::SMALLINT,
        0
    )
END;

ALTER TABLE "treatment"
    ALTER COLUMN "times_per_month" SET NOT NULL,
    DROP COLUMN "frequency";

COMMIT;
