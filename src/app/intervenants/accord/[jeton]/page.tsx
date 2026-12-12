import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte } from "@/components/ui";
import { intervenantParJeton } from "@/lib/intervenants";
import { repondreAccord } from "../../actions";
import { FicheIntervenant } from "../../fiche";

export const metadata: Metadata = { title: "Ton accord", robots: { index: false } };

export default function PageAccord({ params }: PageProps<"/intervenants/accord/[jeton]">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-10 sm:px-10">
        <Suspense fallback={<Chargement />}>
          <Contenu params={params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/intervenants/accord/[jeton]">, "params">) {
  const { jeton } = await params;
  const i = await intervenantParJeton(jeton);
  if (!i) {
    return (
      <Carte className="p-6">
        <h1 className="titre text-2xl">Lien inconnu</h1>
        <p className="mt-2 text-encre-2">Ce lien n&apos;est plus valable : la fiche a été supprimée, ou une nouvelle demande t&apos;a été envoyée depuis.</p>
      </Carte>
    );
  }
  const publique = i.statut === "public";
  return (
    <>
      <p className="etiquette">Annuaire des intervenants</p>
      <h1 className="titre mt-1 text-3xl">
        {publique ? (
          <>
            Ta fiche est <em>publiée</em>
          </>
        ) : (
          <>
            Ton <em>accord</em> avant publication
          </>
        )}
      </h1>
      <p className="mt-3 text-encre-2">
        {publique
          ? "Tu peux la retirer à tout moment avec le bouton ci-dessous : elle disparaît aussitôt du site."
          : i.statut === "en_attente"
            ? `${i.communaute?.nom ?? "L'Institut français du Togo"} propose de te présenter ainsi. Ton adresse email n'est jamais affichée.`
            : "Ta fiche n'est pas publiée. Tu peux encore changer d'avis."}
      </p>
      <div className="mt-6">
        <FicheIntervenant i={{ ...i, liens: (i.liens ?? {}) as Record<string, string> }} />
      </div>
      <form action={repondreAccord} className="mt-6 flex flex-wrap gap-3">
        <input type="hidden" name="jeton" value={jeton} />
        {!publique && (
          <button name="choix" value="accepter" className="min-h-12 rounded-full bg-laterite px-6 font-bold text-white">
            J&apos;accepte la publication
          </button>
        )}
        {i.statut !== "refuse" && i.statut !== "retire" && (
          <button name="choix" value="refuser" className="bouton-secondaire min-h-12 rounded-full px-6 font-bold">
            {publique ? "Retirer ma fiche" : "Je refuse"}
          </button>
        )}
      </form>
      <p className="mt-4 text-xs text-encre-2">Une erreur dans la fiche ? Réponds à la communauté qui l&apos;a créée : elle peut la corriger avant ton accord.</p>
    </>
  );
}
