import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";

export async function GET(request: Request) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const id = new URL(request.url).pathname.split("/").at(-1)?.replace(/\.csv$/, "") ?? "";
  const c = await db.communaute.findFirst({ where: { id, ...(role === "admin_ift" ? {} : { responsables: { some: { userId: user.id } } }) }, select: { slug: true } });
  if (!c) return new Response("Interdit", { status: 403 });
  const membres = await db.membreCommunaute.findMany({ where: { communauteId: id, statut: "membre" }, orderBy: { rejointLe: "asc" }, select: { statut: true, afficherPubliquement: true, rejointLe: true, user: { select: { name: true, email: true } } } });
  const csv = ["nom,email,statut,date_adhesion,accord_affichage", ...membres.map((m) => [m.user.name, m.user.email, m.statut, m.rejointLe?.toISOString() ?? "", m.afficherPubliquement ? "oui" : "non"].map((v) => `"${v.replaceAll('"', '""')}"`).join(","))].join("\r\n");
  return new Response(`\uFEFF${csv}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="membres-${c.slug}.csv"`, "Cache-Control": "private, no-store" } });
}
