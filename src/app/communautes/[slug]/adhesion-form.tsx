import Link from "next/link";
import { db } from "@/lib/db";
import { lireSession } from "@/lib/session";
import { adherer } from "./adhesion";

export async function ActionAdhesion({ communauteId, slug }: { communauteId: string; slug: string }) {
  const session = await lireSession();
  if (!session) return <Link href={`/inscription?suite=${encodeURIComponent(`/communautes/${slug}`)}`} className="inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-6 font-bold text-white">Adhérer</Link>;
  const adhesion = await db.membreCommunaute.findUnique({ where: { userId_communauteId: { userId: session.user.id, communauteId } }, select: { statut: true } });
  if (adhesion?.statut === "membre") return <p className="rounded-xl bg-surface px-4 py-3 text-sm font-semibold">Tu es membre de cette communauté.</p>;
  if (adhesion?.statut === "en_attente") return <p className="rounded-xl bg-surface px-4 py-3 text-sm font-semibold">Ta demande d’adhésion est en attente.</p>;
  return <form action={adherer}><input type="hidden" name="slug" value={slug} /><button className="inline-flex min-h-12 items-center justify-center rounded-full bg-laterite px-6 font-bold text-white">Adhérer</button></form>;
}
