import type { Metadata } from "next";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { maintenantMs } from "@/lib/evenements";
import { chargerEspace, demandesDe } from "../donnees";
import { AucuneCommunaute, BoutonReserver, CarteDemande, ContreProposition, LigneDemande, Vide } from "../elements";

export const metadata: Metadata = { title: "Salles et demandes · Ma communauté" };

// Demandes de salle de la communauté : d'abord celles qui attendent une réponse, puis celles que l'IFT
// examine, les validées à venir, et l'historique replié.
export default function PageDemandes() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  const { user, role, active } = await chargerEspace();
  const titre = <>Salles et <em>demandes</em></>;
  if (!active) {
    return (
      <CoquilleEspace user={user} role={role} titre={titre}>
        <AucuneCommunaute />
      </CoquilleEspace>
    );
  }
  const { contrePropositions, enExamen, validees, historique } = await demandesDe(active.id, maintenantMs());
  const vide = contrePropositions.length + enExamen.length + validees.length + historique.length === 0;

  return (
    <CoquilleEspace user={user} role={role} communaute titre={titre} actions={active.statut === "validee" ? <BoutonReserver /> : undefined}>
      {vide && <Vide>Aucune demande pour l&apos;instant. Une demande de salle est le point de départ de chaque événement.</Vide>}

      {contrePropositions.length > 0 && (
        <section aria-labelledby="titre-repondre" className="grid gap-2">
          <h2 id="titre-repondre" className="titre text-xl">
            À <em>répondre</em>
          </h2>
          {contrePropositions.map((d) => <ContreProposition key={d.id} d={d} />)}
        </section>
      )}

      <div className="grid gap-x-6 gap-y-3 lg:grid-cols-2">
        {enExamen.length > 0 && (
          <section aria-labelledby="titre-examen" className="grid content-start gap-2">
            <h2 id="titre-examen" className="titre mt-2 text-xl">
              En <em>examen</em>
            </h2>
            {enExamen.map((d) => <CarteDemande key={d.id} d={d} texte="L'IFT examine la salle demandée." />)}
          </section>
        )}
        {validees.length > 0 && (
          <section aria-labelledby="titre-validees" className="grid content-start gap-2">
            <h2 id="titre-validees" className="titre mt-2 text-xl">
              <em>Validées</em>
            </h2>
            {validees.map((d) => <CarteDemande key={d.id} d={d} />)}
          </section>
        )}
      </div>

      {historique.length > 0 && (
        <details className="rounded-carte bg-surface p-4 shadow-carte">
          <summary className="min-h-11 cursor-pointer content-center font-bold">Historique des demandes ({historique.length})</summary>
          <ul className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
            {historique.map((d) => (
              <li key={d.id}>
                <LigneDemande d={d} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </CoquilleEspace>
  );
}
