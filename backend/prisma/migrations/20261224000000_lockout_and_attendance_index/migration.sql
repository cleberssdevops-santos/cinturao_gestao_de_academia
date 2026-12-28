-- AlterTable: bloqueio progressivo de login
ALTER TABLE "users" ADD COLUMN "failed_login_attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD COLUMN "locked_until" TIMESTAMP(3);

-- CreateIndex: acelera contagem de presenças por atleta no cálculo de elegibilidade
CREATE INDEX "attendances_tenant_id_athlete_id_check_in_date_idx" ON "attendances"("tenant_id", "athlete_id", "check_in_date");
