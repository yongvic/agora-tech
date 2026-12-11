import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { attestationParCode } from "@/lib/apres";
import { jourLong, plage } from "@/lib/evenements";

export const metadata: Metadata = { title: "Vérifier une attestation", robots: { index: false } };

// P-10 Vérification d'une attestation (page ouverte par le QR imprimé sur le PDF).
export default function PageVerification({ params }: PageProps<"/attestations/[code]">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-10">
        <Suspense fallback={<Chargement lignes={2} />}>
          <Contenu params={params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/attestations/[code]">, "params">) {
  const code = (await params).code;
  const a = /^[A-Z0-9]{6,20}$/i.test(code) ? await attestationParCode(code) : null;
  if (!a) {
    return (
      <Carte className="border-l-[6px] border-danger p-6">
        <p className="etiquette">Vérification</p>
        <h1 className="titre mt-2 text-3xl">Attestation <em>introuvable</em></h1>
        <p className="mt-3 text-sm text-encre-2">Aucune attestation Agora Tech ne porte le code « {code} ». Elle n&apos;est pas authentique.</p>
      </Carte>
    );
  }
  if (a.evenement.statut === "annule") {
    return (
      <Carte className="border-l-[6px] border-alerte p-6">
        <p className="etiquette">Vérification · code {a.code}</p>
        <h1 className="titre mt-2 text-3xl">Attestation <em>non valable</em></h1>
        <p className="mt-3 text-sm text-encre-2">L&apos;événement « {a.evenement.titre} » a été annulé : cette attestation n&apos;a plus de valeur.</p>
      </Carte>
    );
  }
  return (
    <Carte className="border-l-[6px] border-succes p-6">
      <p className="etiquette">Attestation authentique · code {a.code}</p>
      <h1 className="titre mt-2 text-3xl">{a.nomTitulaire}</h1>
      <p className="mt-3">
        a participé à <b>{a.evenement.titre}</b> ({a.evenement.format.toLowerCase()} organisé par {a.evenement.communaute.nom}), le{" "}
        {jourLong(a.evenement.debut)}, {plage(a.evenement.debut, a.evenement.fin)}, à l&apos;Institut français du Togo.
      </p>
      <p className="mt-4 text-xs text-encre-2">Présence enregistrée à l&apos;entrée par l&apos;organisateur, à l&apos;aide du passeport Agora Tech.</p>
      <a href={`/attestations/${a.code}/pdf`} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
        Télécharger le PDF
      </a>
    </Carte>
  );
}
