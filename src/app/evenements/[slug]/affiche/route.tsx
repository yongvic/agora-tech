import { afficheEvenement } from "@/lib/partage";

// Affiche en portrait (1080 × 1350) à télécharger pour un statut WhatsApp ou une story.
export async function GET(_request: Request, { params }: RouteContext<"/evenements/[slug]/affiche">) {
  const { slug } = await params;
  const image = await afficheEvenement(slug, "portrait");
  if (!image) return new Response("Événement introuvable.", { status: 404 });
  const octets = await image.arrayBuffer();
  return new Response(octets, {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="agora-tech-${slug}.png"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
