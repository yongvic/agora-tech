-- AlterTable
ALTER TABLE "salle" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "base_notion" (
    "table" TEXT NOT NULL,
    "databaseId" TEXT NOT NULL,
    "dataSourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "base_notion_pkey" PRIMARY KEY ("table")
);

-- CreateTable
CREATE TABLE "lien_notion" (
    "id" TEXT NOT NULL,
    "table" TEXT NOT NULL,
    "ligneId" TEXT NOT NULL,
    "notionPageId" TEXT NOT NULL,
    "empreintePortail" TEXT NOT NULL,
    "empreinteTextes" TEXT NOT NULL,
    "notionEditeLe" TIMESTAMP(3) NOT NULL,
    "derniereSynchro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lien_notion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_notion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "enCoursDepuis" TIMESTAMP(3),
    "relancer" BOOLEAN NOT NULL DEFAULT false,
    "termineeLe" TIMESTAMP(3),
    "resultat" TEXT,
    "erreur" TEXT,

    CONSTRAINT "sync_notion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historique" (
    "id" TEXT NOT NULL,
    "table" TEXT NOT NULL,
    "ligneId" TEXT NOT NULL,
    "avant" JSONB NOT NULL,
    "apres" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "auteurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historique_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lien_notion_notionPageId_key" ON "lien_notion"("notionPageId");

-- CreateIndex
CREATE UNIQUE INDEX "lien_notion_table_ligneId_key" ON "lien_notion"("table", "ligneId");

-- CreateIndex
CREATE INDEX "historique_table_ligneId_idx" ON "historique"("table", "ligneId");
