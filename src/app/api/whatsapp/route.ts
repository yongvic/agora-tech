import { autorisationValide } from "@/lib/secret-cron";
import { traiterMessageWhatsapp } from "@/lib/whatsapp/traiter";

// Le worker Docker (workers/whatsapp) envoie ici chaque message reçu sur le numéro Agora Tech.
export async function POST(request: Request) {
  const secret = process.env.WHATSAPP_SECRET;
  if (!autorisationValide(request, secret)) {
    return Response.json({ reponses: [] }, { status: 401 });
  }

  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return Response.json({ reponses: ["Message illisible."] }, { status: 400 });
  }
  if (!corps || typeof corps !== "object") return Response.json({ reponses: [] }, { status: 400 });
  const de = "de" in corps && typeof corps.de === "string" ? corps.de : "";
  const texte = "texte" in corps && typeof corps.texte === "string" ? corps.texte : "";

  try {
    return Response.json({ reponses: await traiterMessageWhatsapp(de, texte) });
  } catch (e) {
    console.error("WhatsApp :", e instanceof Error ? e.message : e);
    return Response.json({
      reponses: ["Une erreur a empêché d'enregistrer la demande. Réessaie dans un instant, ou réserve depuis le site."],
    });
  }
}
