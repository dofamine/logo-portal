CREATE TYPE "EPriority" AS ENUM ('urgent', 'high', 'medium', 'low');
CREATE TYPE "ETaskStatus" AS ENUM ('new', 'progress', 'done', 'canceled');
CREATE TABLE "tasks"
(
    "id"            TEXT          NOT NULL,
    "status"        "ETaskStatus" NOT NULL DEFAULT 'new',
    "priority"      "EPriority"   NOT NULL,
    "title"         VARCHAR(200)  NOT NULL,
    "body"          TEXT          NOT NULL,
    "assignee_id"   TEXT          NOT NULL,
    "created_by_id" TEXT,
    "created_at"    TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"    TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "tasks_assignee_id_status_created_at_id_idx" ON "tasks" ("assignee_id", "status", "created_at", "id");
CREATE INDEX "tasks_assignee_id_status_priority_created_at_id_idx" ON "tasks" ("assignee_id", "status", "priority", "created_at", "id");
CREATE INDEX "tasks_created_by_id_idx" ON "tasks" ("created_by_id");
ALTER TABLE "tasks"
    ADD CONSTRAINT "tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks"
    ADD CONSTRAINT "tasks_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
