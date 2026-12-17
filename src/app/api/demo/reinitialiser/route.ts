import { revalidatePath } from "next/cache";
import pg from "pg";
import { estDemo } from "@/lib/demo";
import { autorisationValide } from "@/lib/secret-cron";
import { reinitialiserDemo } from "../../../../../scripts/donnees-demo.mjs";

// Remise à zéro nocturne du site de démonstration, appelée par le cron de Vercel avec
// « Authorization: Bearer CRON_SECRET ». N'existe que sur le site de démonstration (AGORA_DEMO=1) ;
// et même là, elle refuse de vider une base qui contient de vrais comptes (voir estBaseDeDemo).
// Le remplissage enchaîne plusieurs centaines d'insertions : on laisse une minute à la fonction.
export const maxDuration = 60;

export async function GET(requete: Request) {
  const secret = process.env.CRON_SECRET;
  if (!estDemo || !secret) return new Response(null, { status: 404 });
  if (!autorisationValide(requete, secret)) return new Response(null, { status: 401 });
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  try {
    await reinitialiserDemo(client);
  } finally {
    await client.end();
  }
  revalidatePath("/", "layout");
  return Response.json({ ok: true });
}
