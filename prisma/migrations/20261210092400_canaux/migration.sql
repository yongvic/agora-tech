-- AlterTable
ALTER TABLE "inscription" ADD COLUMN     "confirmeLe" TIMESTAMP(3),
ADD COLUMN     "libereeLe" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "lettreInfo" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "file_message" (
    "id" TEXT NOT NULL,
    "canal" TEXT NOT NULL DEFAULT 'email',
    "destinataire" TEXT NOT NULL,
    "sujet" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "html" TEXT,
    "cle" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'en_attente',
    "tentatives" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,
    "envoyeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lettre_info" (
    "id" TEXT NOT NULL,
    "semaine" TIMESTAMP(3) NOT NULL,
    "sujet" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'brouillon',
    "valideePar" TEXT,
    "envoyeeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lettre_info_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "file_message_cle_key" ON "file_message"("cle");

-- CreateIndex
CREATE INDEX "file_message_statut_createdAt_idx" ON "file_message"("statut", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "lettre_info_semaine_key" ON "lettre_info"("semaine");
