CREATE TABLE "patient_preference" (
    "user_id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,

    CONSTRAINT "patient_preference_pkey" PRIMARY KEY ("user_id", "patient_id")
);

CREATE INDEX "patient_preference_patient_id_idx" ON "patient_preference"("patient_id");

ALTER TABLE "patient_preference" ADD CONSTRAINT "patient_preference_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "patient_preference" ADD CONSTRAINT "patient_preference_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;
