-- CreateEnum
CREATE TYPE "StatutIntervenant" AS ENUM ('en_attente', 'public', 'refuse', 'retire');

-- AlterTable
ALTER TABLE "avis" ADD COLUMN     "motifIA" TEXT,
ADD COLUMN     "signaleIA" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "communaute" ADD COLUMN     "descriptionEn" TEXT,
ADD COLUMN     "logo" TEXT;

-- AlterTable
ALTER TABLE "compte_rendu" ADD COLUMN     "contenuEn" TEXT;

-- AlterTable
ALTER TABLE "convention" ADD COLUMN     "document" TEXT,
ADD COLUMN     "documentNom" TEXT;

-- AlterTable
ALTER TABLE "evenement" ADD COLUMN     "descriptionEn" TEXT,
ADD COLUMN     "resumeAvis" TEXT,
ADD COLUMN     "resumeAvisLe" TIMESTAMP(3),
ADD COLUMN     "resumeAvisNb" INTEGER,
ADD COLUMN     "titreEn" TEXT;

-- AlterTable
ALTER TABLE "file_message" ADD COLUMN     "piecesJointes" JSONB;

-- AlterTable
ALTER TABLE "opportunite" ADD COLUMN     "communautesCiblees" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "situations" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "photo" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "largeur" INTEGER,
    "hauteur" INTEGER,
    "description" TEXT,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "photo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suivi_communaute" (
    "userId" TEXT NOT NULL,
    "communauteId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suivi_communaute_pkey" PRIMARY KEY ("userId","communauteId")
);

-- CreateTable
CREATE TABLE "intervenant" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "fonction" TEXT,
    "bio" TEXT NOT NULL,
    "sujets" TEXT[],
    "liens" JSONB,
    "email" TEXT NOT NULL,
    "statut" "StatutIntervenant" NOT NULL DEFAULT 'en_attente',
    "jetonConsentement" TEXT,
    "consentementLe" TIMESTAMP(3),
    "communauteId" TEXT,
    "creePar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "intervenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evenement_intervenant" (
    "evenementId" TEXT NOT NULL,
    "intervenantId" TEXT NOT NULL,

    CONSTRAINT "evenement_intervenant_pkey" PRIMARY KEY ("evenementId","intervenantId")
);

-- CreateIndex
CREATE INDEX "photo_evenementId_ordre_idx" ON "photo"("evenementId", "ordre");

-- CreateIndex
CREATE INDEX "suivi_communaute_communauteId_idx" ON "suivi_communaute"("communauteId");

-- CreateIndex
CREATE UNIQUE INDEX "intervenant_slug_key" ON "intervenant"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "intervenant_jetonConsentement_key" ON "intervenant"("jetonConsentement");

-- CreateIndex
CREATE INDEX "intervenant_statut_idx" ON "intervenant"("statut");

-- CreateIndex
CREATE INDEX "evenement_intervenant_intervenantId_idx" ON "evenement_intervenant"("intervenantId");

-- AddForeignKey
ALTER TABLE "photo" ADD CONSTRAINT "photo_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suivi_communaute" ADD CONSTRAINT "suivi_communaute_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suivi_communaute" ADD CONSTRAINT "suivi_communaute_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "intervenant" ADD CONSTRAINT "intervenant_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evenement_intervenant" ADD CONSTRAINT "evenement_intervenant_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evenement_intervenant" ADD CONSTRAINT "evenement_intervenant_intervenantId_fkey" FOREIGN KEY ("intervenantId") REFERENCES "intervenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
