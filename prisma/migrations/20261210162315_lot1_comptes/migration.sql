-- Lot 1 : nom figé sur les attestations, limiteurs de tentatives.

-- AlterTable : colonne ajoutée vide, remplie avec le nom actuel des titulaires, puis rendue obligatoire.
ALTER TABLE "attestation" ADD COLUMN "nomTitulaire" TEXT;
UPDATE "attestation" a SET "nomTitulaire" = u."name" FROM "user" u WHERE u."id" = a."userId";
ALTER TABLE "attestation" ALTER COLUMN "nomTitulaire" SET NOT NULL;

-- CreateTable
CREATE TABLE "rate_limit" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "lastRequest" BIGINT NOT NULL,

    CONSTRAINT "rate_limit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "limite_debit" (
    "cle" TEXT NOT NULL,
    "compte" INTEGER NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "limite_debit_pkey" PRIMARY KEY ("cle")
);

-- CreateIndex
CREATE UNIQUE INDEX "rate_limit_key_key" ON "rate_limit"("key");

-- CreateIndex
CREATE INDEX "limite_debit_debut_idx" ON "limite_debit"("debut");
