-- CreateTable
CREATE TABLE "partenaire" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "secteur" TEXT NOT NULL,
    "siteWeb" TEXT,
    "description" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'candidature',
    "traiteLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partenaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proposition_soutien" (
    "id" TEXT NOT NULL,
    "partenaireId" TEXT NOT NULL,
    "communauteId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'envoyee',
    "reponduLe" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proposition_soutien_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunite" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "themes" TEXT[],
    "lien" TEXT,
    "dateLimite" TIMESTAMP(3),
    "statut" TEXT NOT NULL DEFAULT 'publiee',
    "publieePar" TEXT,
    "partenaireId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "opportunite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "edition_trophees" (
    "id" TEXT NOT NULL,
    "annee" INTEGER NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'preparation',
    "voteFin" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "edition_trophees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nomine" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "cibleType" TEXT NOT NULL,
    "cibleId" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "rang" INTEGER NOT NULL,

    CONSTRAINT "nomine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vote" (
    "id" TEXT NOT NULL,
    "editionId" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "nomineId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "partenaire_userId_key" ON "partenaire"("userId");

-- CreateIndex
CREATE INDEX "proposition_soutien_communauteId_idx" ON "proposition_soutien"("communauteId");

-- CreateIndex
CREATE INDEX "proposition_soutien_partenaireId_idx" ON "proposition_soutien"("partenaireId");

-- CreateIndex
CREATE UNIQUE INDEX "opportunite_slug_key" ON "opportunite"("slug");

-- CreateIndex
CREATE INDEX "opportunite_statut_dateLimite_idx" ON "opportunite"("statut", "dateLimite");

-- CreateIndex
CREATE UNIQUE INDEX "edition_trophees_annee_key" ON "edition_trophees"("annee");

-- CreateIndex
CREATE UNIQUE INDEX "nomine_editionId_categorie_cibleId_key" ON "nomine"("editionId", "categorie", "cibleId");

-- CreateIndex
CREATE UNIQUE INDEX "vote_editionId_categorie_userId_key" ON "vote"("editionId", "categorie", "userId");

-- AddForeignKey
ALTER TABLE "partenaire" ADD CONSTRAINT "partenaire_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposition_soutien" ADD CONSTRAINT "proposition_soutien_partenaireId_fkey" FOREIGN KEY ("partenaireId") REFERENCES "partenaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proposition_soutien" ADD CONSTRAINT "proposition_soutien_communauteId_fkey" FOREIGN KEY ("communauteId") REFERENCES "communaute"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunite" ADD CONSTRAINT "opportunite_partenaireId_fkey" FOREIGN KEY ("partenaireId") REFERENCES "partenaire"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nomine" ADD CONSTRAINT "nomine_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "edition_trophees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vote" ADD CONSTRAINT "vote_editionId_fkey" FOREIGN KEY ("editionId") REFERENCES "edition_trophees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vote" ADD CONSTRAINT "vote_nomineId_fkey" FOREIGN KEY ("nomineId") REFERENCES "nomine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vote" ADD CONSTRAINT "vote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
