-- AlterTable: dias da semana estruturados (0=Dom ... 6=Sáb) e espaço/tatame da turma
ALTER TABLE "class_groups" ADD COLUMN "week_days" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "class_groups" ADD COLUMN "room" TEXT;

-- Backfill: converte o texto livre antigo (ex.: 'Seg, Qua, Sex') em lista de dias
UPDATE "class_groups"
SET "week_days" = ARRAY(
  SELECT t.d
  FROM (
    VALUES
      (0, 'dom'), (0, 'sun'),
      (1, 'seg'), (1, 'mon'),
      (2, 'ter'), (2, 'tue'),
      (3, 'qua'), (3, 'wed'),
      (4, 'qui'), (4, 'thu'),
      (5, 'sex'), (5, 'fri'),
      (6, 'sab'), (6, 'sáb'), (6, 'sat')
  ) AS t(d, token)
  WHERE lower("days_of_week") LIKE '%' || t.token || '%'
  ORDER BY t.d
);

-- AlterTable: avaliação técnica, comportamento e resultados em competição no atleta
ALTER TABLE "athletes" ADD COLUMN "technical_evaluation" INTEGER;
ALTER TABLE "athletes" ADD COLUMN "behavior_evaluation" INTEGER;
ALTER TABLE "athletes" ADD COLUMN "competition_results" TEXT;

-- CreateTable: regras de graduação por unidade, faixa e faixa etária (CHILD/ADULT)
CREATE TABLE "graduation_rules" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "belt" "Belt" NOT NULL,
    "age_group" TEXT NOT NULL,
    "classes_per_stripe" INTEGER NOT NULL,
    "min_months_in_belt" INTEGER NOT NULL DEFAULT 0,
    "min_technical_score" INTEGER,
    "min_behavior_score" INTEGER,
    "require_competition" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "graduation_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "graduation_rules_tenant_id_belt_age_group_key" ON "graduation_rules"("tenant_id", "belt", "age_group");

-- AddForeignKey
ALTER TABLE "graduation_rules" ADD CONSTRAINT "graduation_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
