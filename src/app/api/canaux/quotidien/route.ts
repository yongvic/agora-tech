import { autorisationValide } from "@/lib/secret-cron";
import { tacheQuotidienne } from "@/lib/canaux/quotidien";

export const maxDuration = 300;

// Rappels, confirmations J-2, suivis, alertes et lettre d'info : cron Vercel chaque jour à 8 h (Lomé).
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!autorisationValide(request, secret)) {
    return new Response("Non autorisé.", { status: 401 });
  }
  try {
    return Response.json(await tacheQuotidienne());
  } catch (e) {
    console.error("Tâche quotidienne :", e);
    return Response.json({ erreur: "La tâche quotidienne a échoué." }, { status: 500 });
  }
}
