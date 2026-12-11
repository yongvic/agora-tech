import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { db } from "@/lib/db";
import { evenementPourCheckin } from "@/lib/checkin";
import { exigerRole } from "@/lib/session";
import { EcranCheckin } from "./ecran";
import { MiseEnCacheHorsLigne } from "@/components/service-worker";

export const metadata: Metadata = { title: "Check-in" };

// R-05 Mode check-in (plein écran sombre, pour scanner dans une salle peu éclairée).
export default function PageCheckin({ params }: PageProps<"/communaute/checkin/[slug]">) {
  return (
    <div className="min-h-screen bg-[#0a0f1c] px-5 py-5 text-[#f7f3ec]">
      <div className="mx-auto max-w-md">
        <Link href="/communaute" className="text-sm font-bold text-[#f2915f]">← Quitter le check-in</Link>
        <div className="mt-4">
          <Suspense fallback={<Chargement lignes={3} />}>
            <Contenu params={params} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function Contenu({ params }: Pick<PageProps<"/communaute/checkin/[slug]">, "params">) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const e = await db.evenement.findUnique({ where: { slug: (await params).slug }, select: { id: true, titre: true } });
  if (!e) notFound();
  const autorise = await evenementPourCheckin(e.id, user.id, role);
  if (!autorise) {
    return (
      <p className="rounded-[20px] bg-[#f7f3ec]/8 p-5 text-sm">
        Le check-in de « {e.titre} » n&apos;est pas accessible : il ouvre 24 h avant l&apos;événement, ferme 12 h après, et il est
        réservé aux responsables de la communauté organisatrice.
      </p>
    );
  }
  return (
    <>
      <MiseEnCacheHorsLigne />
      <EcranCheckin evenementId={e.id} titre={e.titre} />
    </>
  );
}
