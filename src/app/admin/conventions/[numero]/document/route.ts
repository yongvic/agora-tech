import { db } from "@/lib/db";
import { lireFichier } from "@/lib/fichiers";
import { lireSession } from "@/lib/session";

// PDF signé d'une convention : servi seulement à l'admin IFT, jamais mis en cache.
export async function GET(_r: Request, { params }: { params: Promise<{ numero: string }> }) {
  const session = await lireSession();
  if (session?.user.role !== "admin_ift") return new Response("Accès réservé à l'IFT.", { status: 403 });
  const numero = Number((await params).numero);
  if (!Number.isInteger(numero)) return new Response("Introuvable.", { status: 404 });
  const c = await db.convention.findUnique({ where: { numero }, select: { document: true, documentNom: true } });
  const f = c?.document ? await lireFichier(c.document) : null;
  if (!f) return new Response("Aucun document joint.", { status: 404 });
  const nom = encodeURIComponent(c!.documentNom ?? `convention-${numero}.pdf`);
  return new Response(f.flux, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename*=UTF-8''${nom}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
