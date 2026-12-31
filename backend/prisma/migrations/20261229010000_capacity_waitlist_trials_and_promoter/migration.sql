-- AlterTable: vagas opcionais por turma
ALTER TABLE "class_groups" ADD COLUMN "capacity" INTEGER;

-- CreateTable: lista de espera da turma
CREATE TABLE "class_waitlist" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "athlete_id" TEXT NOT NULL,
    "class_group_id" TEXT NOT NULL,
    "notified_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "class_waitlist_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "class_waitlist_athlete_id_class_group_id_key" ON "class_waitlist"("athlete_id", "class_group_id");
CREATE INDEX "class_waitlist_tenant_id_class_group_id_idx" ON "class_waitlist"("tenant_id", "class_group_id");
CREATE INDEX "class_waitlist_tenant_id_athlete_id_idx" ON "class_waitlist"("tenant_id", "athlete_id");

ALTER TABLE "class_waitlist" ADD CONSTRAINT "class_waitlist_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "class_waitlist" ADD CONSTRAINT "class_waitlist_athlete_id_fkey" FOREIGN KEY ("athlete_id") REFERENCES "athletes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "class_waitlist" ADD CONSTRAINT "class_waitlist_class_group_id_fkey" FOREIGN KEY ("class_group_id") REFERENCES "class_groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable: aulas experimentais
CREATE TABLE "trial_classes" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "source" TEXT,
    "class_group_id" TEXT,
    "scheduled_date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "notes" TEXT,
    "athlete_id" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trial_classes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "trial_classes_tenant_id_status_idx" ON "trial_classes"("tenant_id", "status");
CREATE INDEX "trial_classes_tenant_id_scheduled_date_idx" ON "trial_classes"("tenant_id", "scheduled_date");

ALTER TABLE "trial_classes" ADD CONSTRAINT "trial_classes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "trial_classes" ADD CONSTRAINT "trial_classes_class_group_id_fkey" FOREIGN KEY ("class_group_id") REFERENCES "class_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "trial_classes" ADD CONSTRAINT "trial_classes_athlete_id_fkey" FOREIGN KEY ("athlete_id") REFERENCES "athletes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable: responsável vinculado à promoção
ALTER TABLE "belt_history" ADD COLUMN "promoted_by_id" TEXT;
ALTER TABLE "belt_history" ADD CONSTRAINT "belt_history_promoted_by_id_fkey" FOREIGN KEY ("promoted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: vincula promoções antigas pelo nome do usuário na mesma unidade
UPDATE "belt_history" bh
SET "promoted_by_id" = tu."user_id"
FROM "users" u
JOIN "tenant_users" tu ON tu."user_id" = u."id"
WHERE bh."promoted_by_id" IS NULL
  AND bh."promoted_by" IS NOT NULL
  AND u."name" = bh."promoted_by"
  AND tu."tenant_id" = bh."tenant_id";
