-- CreateEnum
CREATE TYPE "StatutCommunaute" AS ENUM ('candidature', 'validee', 'refusee', 'suspendue');

-- CreateTable
CREATE TABLE "communaute" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "themes" TEXT[],
    "siteWeb" TEXT,
    "reseaux" JSONB,
    "statut" "StatutCommunaute" NOT NULL DEFAULT 'candidature',
    "motifRefus" TEXT,
    "contactNom" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "contactTelephone" TEXT NOT NULL,
    "candidatureLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traiteeLe" TIMESTAMP(3),
    "traiteePar" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communaute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsable_communaute" (
    "communauteId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "responsable_communaute_pkey" PRIMARY KEY ("communauteId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "communaute_slug_key" ON "communaute"("slug");

-- CreateIndex
CREATE INDEX "communaute_statut_idx" ON "communaute"("statut");

-- CreateIndex
CREATE INDEX "communaute_contactEmail_idx" ON "communaute"("contactEmail");

-- CreateIndex
CREATE INDEX "responsable_communaute_userId_idx" ON "responsable_communaute"("userId");

-- AddForeignKey
ALTER TABLE "communaute" ADD CONSTRAINT "communaute_traiteePar_fkey" FOREIGN KEY ("traiteePar") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsable_communaute" ADD CONSTRAINT "responsable_communaute_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsable_communaute" ADD CONSTRAINT "responsable_communaute_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
