import { afficheEvenement } from "@/lib/partage";
import { evenementPublic } from "@/lib/evenements";

// Affiche à télécharger pour un statut WhatsApp ou une story : la vraie affiche de l'événement si la
// communauté en a envoyé une, sinon le visuel généré en portrait (1080 × 1350).
// ?format=story : visuel généré en 1080 × 1920 (statut WhatsApp, story), même si une affiche existe.
export async function GET(request: Request, { params }: RouteContext<"/evenements/[slug]/affiche">) {
  const { slug } = await params;
  const story = new URL(request.url).searchParams.get("format") === "story";
  const e = await evenementPublic(slug);
  if (!e) return new Response("Événement introuvable.", { status: 404 });
  if (e.affiche && !story) {
    const r = await fetch(e.affiche);
    if (r.ok) {
      const type = r.headers.get("content-type") ?? "image/jpeg";
      const extension = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
      return new Response(await r.arrayBuffer(), {
        headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="agora-tech-${slug}.${extension}"`, "Cache-Control": "public, max-age=3600" },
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
