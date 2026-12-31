BEGIN;

ALTER TABLE "class_info"
    DROP COLUMN "date",
    ADD COLUMN "school_year" VARCHAR(9);

ALTER TABLE "class_info" ADD CONSTRAINT "class_info_school_year_check" CHECK (
    CASE WHEN "school_year" IS NULL THEN TRUE
    WHEN "school_year" ~ '^[0-9]{4}-[0-9]{4}$' THEN
        LEFT("school_year", 4)::integer > 0
        AND RIGHT("school_year", 4)::integer = LEFT("school_year", 4)::integer + 1
    ELSE FALSE END
);

COMMIT;
