import { afficheEvenement } from "@/lib/partage";
import { evenementPublic, STATUTS_ORGANISATRICE } from "@/lib/evenements";
import { lireImagePartage } from "@/lib/image-partage";

// Affiche à télécharger pour un statut WhatsApp ou une story : la vraie affiche de l'événement si la
// communauté en a envoyé une, sinon le visuel généré en portrait (1080 × 1350).
// ?format=story : visuel généré en 1080 × 1920 (statut WhatsApp, story), même si une affiche existe.
export async function GET(request: Request, { params }: RouteContext<"/evenements/[slug]/affiche">) {
  const { slug } = await params;
  const story = new URL(request.url).searchParams.get("format") === "story";
  const e = await evenementPublic(slug);
  if (!e || !STATUTS_ORGANISATRICE.includes(e.communaute.statut)) return new Response("Événement introuvable.", { status: 404 });
  if (e.affiche && !story && e.statut === "publie") {
    const r = await lireImagePartage(e.affiche, "affiche");
    if (r) {
      const extension = r.mime.includes("png") ? "png" : r.mime.includes("webp") ? "webp" : "jpg";
      return new Response(new Uint8Array(r.donnees), {
        headers: { "Content-Type": r.mime, "Content-Disposition": `attachment; filename="agora-tech-${slug}.${extension}"`, "Cache-Control": "public, max-age=3600" },
      });
    }
  }
  const image = await afficheEvenement(slug, story ? "story" : "portrait");
  if (!image) return new Response("Événement introuvable.", { status: 404 });
  return new Response(await image.arrayBuffer(), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="agora-tech-${slug}${story ? "-story" : ""}.png"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
