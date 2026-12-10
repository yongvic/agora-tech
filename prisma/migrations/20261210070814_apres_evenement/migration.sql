-- CreateTable
CREATE TABLE "bilan" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "pointsForts" TEXT,
    "difficultes" TEXT,
    "besoins" TEXT,
    "remplitPar" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bilan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compte_rendu" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "publie" BOOLEAN NOT NULL DEFAULT false,
    "publieLe" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compte_rendu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "avis" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "note" INTEGER NOT NULL,
    "noteContenu" INTEGER,
    "noteOrganisation" INTEGER,
    "noteIntervenants" INTEGER,
    "noteLieu" INTEGER,
    "commentaire" TEXT,
    "recommande" BOOLEAN,
    "retourPrive" TEXT,
    "masque" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "avis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attestation" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emiseLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attestation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bilan_evenementId_key" ON "bilan"("evenementId");

-- CreateIndex
CREATE UNIQUE INDEX "compte_rendu_evenementId_key" ON "compte_rendu"("evenementId");

-- CreateIndex
CREATE INDEX "media_evenementId_idx" ON "media"("evenementId");

-- CreateIndex
CREATE INDEX "avis_evenementId_masque_idx" ON "avis"("evenementId", "masque");

-- CreateIndex
CREATE UNIQUE INDEX "avis_evenementId_userId_key" ON "avis"("evenementId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "attestation_code_key" ON "attestation"("code");

-- CreateIndex
CREATE UNIQUE INDEX "attestation_evenementId_userId_key" ON "attestation"("evenementId", "userId");

-- AddForeignKey
ALTER TABLE "bilan" ADD CONSTRAINT "bilan_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compte_rendu" ADD CONSTRAINT "compte_rendu_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avis" ADD CONSTRAINT "avis_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attestation" ADD CONSTRAINT "attestation_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attestation" ADD CONSTRAINT "attestation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
