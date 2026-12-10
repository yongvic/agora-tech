import { afficheEvenement } from "@/lib/partage";

// Aperçu affiché quand le lien d'un événement est partagé (WhatsApp, LinkedIn, Facebook...).
export const alt = "Affiche de l'événement sur Agora Tech";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const image = await afficheEvenement((await params).slug, "paysage");
  return image ?? new Response("Introuvable", { status: 404 });
}
