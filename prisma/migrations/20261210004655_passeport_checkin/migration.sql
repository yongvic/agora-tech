-- CreateEnum
CREATE TYPE "OriginePasseport" AS ENUM ('en_ligne', 'express_sur_place');

-- CreateEnum
CREATE TYPE "ModePresence" AS ENUM ('qr', 'express', 'manuel');

-- CreateTable
CREATE TABLE "passeport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "qrToken" TEXT NOT NULL,
    "origine" "OriginePasseport" NOT NULL DEFAULT 'en_ligne',
    "genre" TEXT,
    "trancheAge" TEXT,
    "statut" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "passeport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "presence" (
    "id" TEXT NOT NULL,
    "evenementId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" "ModePresence" NOT NULL,
    "scanneeLe" TIMESTAMP(3) NOT NULL,
    "scanneePar" TEXT,
    "appareilId" TEXT,
    "synchroniseeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "presence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "passeport_userId_key" ON "passeport"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "passeport_qrToken_key" ON "passeport"("qrToken");

-- CreateIndex
CREATE INDEX "presence_evenementId_idx" ON "presence"("evenementId");

-- CreateIndex
CREATE UNIQUE INDEX "presence_evenementId_userId_key" ON "presence"("evenementId", "userId");

-- AddForeignKey
ALTER TABLE "passeport" ADD CONSTRAINT "passeport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presence" ADD CONSTRAINT "presence_evenementId_fkey" FOREIGN KEY ("evenementId") REFERENCES "evenement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presence" ADD CONSTRAINT "presence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "presence" ADD CONSTRAINT "presence_scanneePar_fkey" FOREIGN KEY ("scanneePar") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
