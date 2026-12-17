CREATE TYPE "ModeAdhesion" AS ENUM ('libre', 'validation');
CREATE TYPE "StatutAdhesion" AS ENUM ('en_attente', 'membre', 'refusee');

ALTER TABLE "communaute"
  ADD COLUMN "couleurAccent" TEXT,
  ADD COLUMN "frequence" TEXT,
  ADD COLUMN "modeAdhesion" "ModeAdhesion" NOT NULL DEFAULT 'libre',
  ADD COLUMN "questionsAdhesion" JSONB;

CREATE TABLE "membre_communaute" (
  "userId" TEXT NOT NULL,
  "communauteId" TEXT NOT NULL,
  "statut" "StatutAdhesion" NOT NULL DEFAULT 'en_attente',
  "afficherPubliquement" BOOLEAN NOT NULL DEFAULT false,
  "reponses" JSONB,
  "demandeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rejointLe" TIMESTAMP(3),
  CONSTRAINT "membre_communaute_pkey" PRIMARY KEY ("userId", "communauteId"),
  CONSTRAINT "membre_communaute_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "membre_communaute_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "membre_communaute_communauteId_statut_idx" ON "membre_communaute"("communauteId", "statut");

