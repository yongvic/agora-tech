import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { db } from "@/lib/db";
import { CRITERES, DELAI_AVIS_JOURS, droitAvis } from "@/lib/apres";
import { jourLong } from "@/lib/evenements";
import { lireSession } from "@/lib/session";
import { FormulaireAvis } from "./formulaire";

export const metadata: Metadata = { title: "Donner mon avis" };

// U-04 Donner mon avis (avis vérifié).
export default function PageAvis({ params }: PageProps<"/evenements/[slug]/avis">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
        <Suspense fallback={<Chargement lignes={3} />}>
          <Contenu params={params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/evenements/[slug]/avis">, "params">) {
  const slug = (await params).slug;
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=/evenements/${slug}/avis`);
  const e = await db.evenement.findUnique({ where: { slug }, select: { id: true, titre: true, debut: true } });
  if (!e) notFound();
  const autorise = await droitAvis(session.user.id, e.id);
  const existant = await db.avis.findUnique({ where: { evenementId_userId: { evenementId: e.id, userId: session.user.id } } });

  return (
    <>
      <Link href={`/evenements/${slug}`} className="text-sm font-bold text-lien">← {e.titre}</Link>
      <p className="etiquette mt-5 first-letter:uppercase">{jourLong(e.debut)}</p>
      <h1 className="titre mt-1 text-3xl">
        {existant ? "Modifier" : "Donner"} mon <em>avis</em>
      </h1>
      <Carte className="mt-5 p-5">
        {autorise ? (
          <FormulaireAvis cleBrouillon={`avis:${e.id}:${session.user.id}`} evenementId={e.id} valeurs={existant ?? {}} criteres={CRITERES} />
        ) : (
          <p className="text-sm text-encre-2">
            Les avis sont réservés aux personnes dont la présence a été enregistrée à l&apos;entrée, pendant {DELAI_AVIS_JOURS} jours
            après l&apos;événement.
          </p>
        )}
      </Carte>
    </>
  );
}
