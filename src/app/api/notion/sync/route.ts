import { timingSafeEqual } from "node:crypto";
import { synchroniser } from "@/lib/notion/sync";

export const maxDuration = 300;

// Synchronisation quotidienne, appelée par le cron de Vercel avec « Authorization: Bearer CRON_SECRET ».
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const recu = request.headers.get("authorization") ?? "";
  const attendu = `Bearer ${secret}`;
  if (!secret || recu.length !== attendu.length || !timingSafeEqual(Buffer.from(recu), Buffer.from(attendu))) {
    return new Response("Non autorisé.", { status: 401 });
  }
  try {
    return Response.json(await synchroniser());
  } catch {
    return Response.json({ erreur: "La synchronisation a échoué." }, { status: 500 });
  }
}
