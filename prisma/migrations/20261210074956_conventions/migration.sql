-- CreateEnum
CREATE TYPE "StatutConvention" AS ENUM ('brouillon', 'active', 'resiliee');

-- CreateEnum
CREATE TYPE "PartieEngagement" AS ENUM ('ift', 'communaute');

-- CreateTable
CREATE TABLE "convention" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "communauteId" TEXT NOT NULL,
    "objet" TEXT NOT NULL,
    "dateSignature" TIMESTAMP(3),
    "dateEffet" TIMESTAMP(3) NOT NULL,
    "dateEcheance" TIMESTAMP(3) NOT NULL,
    "statut" "StatutConvention" NOT NULL DEFAULT 'active',
    "notes" TEXT,
    "creePar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "convention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "engagement" (
    "id" TEXT NOT NULL,
    "conventionId" TEXT NOT NULL,
    "partie" "PartieEngagement" NOT NULL,
    "description" TEXT NOT NULL,
    "indicateur" TEXT,
    "cible" DOUBLE PRECISION,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "engagement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "convention_numero_key" ON "convention"("numero");

-- CreateIndex
CREATE INDEX "convention_communauteId_idx" ON "convention"("communauteId");

-- CreateIndex
CREATE INDEX "convention_dateEcheance_idx" ON "convention"("dateEcheance");

-- CreateIndex
CREATE INDEX "engagement_conventionId_idx" ON "engagement"("conventionId");

-- AddForeignKey
ALTER TABLE "convention" ADD CONSTRAINT "convention_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "engagement" ADD CONSTRAINT "engagement_conventionId_fkey" FOREIGN KEY ("conventionId") REFERENCES "convention"("id") ON DELETE CASCADE ON UPDATE CASCADE;
