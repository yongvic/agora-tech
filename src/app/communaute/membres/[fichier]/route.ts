import { communauteGeree } from "@/lib/adhesions";
import { celluleCsv } from "@/lib/csv-membres";
import { db } from "@/lib/db";
import { lireSession } from "@/lib/session";

const cache = { "Cache-Control": "private, no-store" };

export async function GET(_request: Request, { params }: { params: Promise<{ fichier: string }> }) {
  const session = await lireSession();
  if (!session) return new Response("Connexion requise", { status: 401, headers: cache });
  const role = session.user.role;
  if (role !== "responsable" && role !== "admin_ift") return new Response("Interdit", { status: 403, headers: cache });
  const { fichier } = await params;
  if (!/^[\w-]{1,100}\.csv$/.test(fichier)) return new Response("Introuvable", { status: 404, headers: cache });
  const c = await db.communaute.findFirst({
    where: communauteGeree(fichier.slice(0, -4), session.user.id, role),
    select: {
      slug: true,
      membres: {
        where: { statut: "membre" }, orderBy: [{ rejointLe: "asc" }, { userId: "asc" }],
        select: { statut: true, rejointLe: true, user: { select: { name: true, email: true } } },
      },
    },
  });
  if (!c) return new Response("Interdit", { status: 403, headers: cache });
  const csv = ["nom,email,statut,date_adhesion", ...c.membres.map(m =>
    [m.user.name, m.user.email, m.statut, m.rejointLe?.toISOString() ?? ""].map(celluleCsv).join(","))].join("\r\n");
  return new Response(`\uFEFF${csv}`, {
    headers: { ...cache, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="membres-${c.slug.replace(/[^\w-]/g, "")}.csv"` },
  });
}
