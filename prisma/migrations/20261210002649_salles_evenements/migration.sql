-- CreateEnum
CREATE TYPE "StatutDemande" AS ENUM ('en_attente', 'validee', 'refusee', 'contre_proposition', 'annulee');

-- CreateEnum
CREATE TYPE "StatutEvenement" AS ENUM ('publie', 'annule');

-- CreateEnum
CREATE TYPE "OrigineEvenement" AS ENUM ('reservation', 'archive');

-- CreateEnum
CREATE TYPE "StatutInscription" AS ENUM ('inscrit', 'en_attente', 'annulee');

-- CreateTable
CREATE TABLE "salle" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "capacite" INTEGER NOT NULL,
    "equipements" TEXT[],
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demande_salle" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "communauteId" TEXT NOT NULL,
    "salleId" TEXT NOT NULL,
    "demandeurId" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "montageDebut" TIMESTAMP(3),
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "themes" TEXT[],
    "capacite" INTEGER NOT NULL,
    "besoins" TEXT,
    "statut" "StatutDemande" NOT NULL DEFAULT 'en_attente',
    "contreDebut" TIMESTAMP(3),
    "contreFin" TIMESTAMP(3),
    "motif" TEXT,
    "traiteePar" TEXT,
    "traiteeLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "demande_salle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evenement" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "demandeId" TEXT,
    "communauteId" TEXT NOT NULL,
    "salleId" TEXT,
    "titre" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "themes" TEXT[],
    "debut" TIMESTAMP(3) NOT NULL,
    "fin" TIMESTAMP(3) NOT NULL,
    "capacite" INTEGER NOT NULL,
    "statut" "StatutEvenement" NOT NULL DEFAULT 'publie',
    "origine" "OrigineEvenement" NOT NULL DEFAULT 'reservation',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "evenement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscription" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "statut" "StatutInscription" NOT NULL DEFAULT 'inscrit',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "salle_nom_key" ON "salle"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "demande_salle_numero_key" ON "demande_salle"("numero");

-- CreateIndex
CREATE INDEX "demande_salle_statut_idx" ON "demande_salle"("statut");

-- CreateIndex
CREATE INDEX "demande_salle_salleId_debut_idx" ON "demande_salle"("salleId", "debut");

-- CreateIndex
CREATE UNIQUE INDEX "evenement_slug_key" ON "evenement"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "evenement_demandeId_key" ON "evenement"("demandeId");

-- CreateIndex
CREATE INDEX "evenement_debut_idx" ON "evenement"("debut");

-- CreateIndex
CREATE INDEX "evenement_communauteId_idx" ON "evenement"("communauteId");

-- CreateIndex
CREATE INDEX "inscription_evenementId_statut_createdAt_idx" ON "inscription"("evenementId", "statut", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "inscription_evenementId_userId_key" ON "inscription"("evenementId", "userId");

-- AddForeignKey
ALTER TABLE "demande_salle" ADD CONSTRAINT "demande_salle_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_salle" ADD CONSTRAINT "demande_salle_salleId_fkey" FOREIGN KEY ("salleId") REFERENCES "salle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_salle" ADD CONSTRAINT "demande_salle_demandeurId_fkey" FOREIGN KEY ("demandeurId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demande_salle" ADD CONSTRAINT "demande_salle_traiteePar_fkey" FOREIGN KEY ("traiteePar") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evenement" ADD CONSTRAINT "evenement_demandeId_fkey" FOREIGN KEY ("demandeId") REFERENCES "demande_salle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evenement" ADD CONSTRAINT "evenement_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evenement" ADD CONSTRAINT "evenement_salleId_fkey" FOREIGN KEY ("salleId") REFERENCES "salle"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription" ADD CONSTRAINT "inscription_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscription" ADD CONSTRAINT "inscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
