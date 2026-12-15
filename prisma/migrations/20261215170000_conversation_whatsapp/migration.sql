-- Conversation d'une demande de salle reçue par WhatsApp.
CREATE TABLE "conversation_whatsapp" (
    "telephone" TEXT NOT NULL,
    "etape" TEXT NOT NULL,
    "userId" TEXT,
    "communauteId" TEXT,
    "brouillon" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "conversation_whatsapp_pkey" PRIMARY KEY ("telephone")
);
