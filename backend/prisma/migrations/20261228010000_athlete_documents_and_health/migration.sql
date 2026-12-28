-- AlterTable: saúde, motivo de saída e documentos do atleta
ALTER TABLE "athletes" ADD COLUMN "health_notes" TEXT;
ALTER TABLE "athletes" ADD COLUMN "exit_reason" TEXT;

-- CreateTable: documentos do atleta (atestado médico, termo de imagem, ficha de inscrição etc.)
CREATE TABLE "athlete_documents" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "athlete_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "file_path" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "athlete_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "athlete_documents_tenant_id_athlete_id_idx" ON "athlete_documents"("tenant_id", "athlete_id");

-- CreateIndex
CREATE INDEX "athlete_documents_tenant_id_type_expires_at_idx" ON "athlete_documents"("tenant_id", "type", "expires_at");

-- AddForeignKey
ALTER TABLE "athlete_documents" ADD CONSTRAINT "athlete_documents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "athlete_documents" ADD CONSTRAINT "athlete_documents_athlete_id_fkey" FOREIGN KEY ("athlete_id") REFERENCES "athletes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
