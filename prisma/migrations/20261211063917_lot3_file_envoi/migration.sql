-- DropIndex
DROP INDEX "file_message_statut_createdAt_idx";

-- AlterTable
ALTER TABLE "file_message" ADD COLUMN     "desabonnement" TEXT,
ADD COLUMN     "priorite" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "prochainEssai" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "file_message_statut_priorite_createdAt_idx" ON "file_message"("statut", "priorite", "createdAt");

-- CreateIndex
CREATE INDEX "file_message_envoyeLe_idx" ON "file_message"("envoyeLe");

-- Messages de la lettre déjà en file : priorité la plus basse.
UPDATE "file_message" SET "priorite" = 2 WHERE "cle" LIKE 'lettre:%';
