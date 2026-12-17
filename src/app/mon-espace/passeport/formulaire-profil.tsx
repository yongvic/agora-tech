"use client";

import { useActionState } from "react";
import { BoutonPilule, MessageErreur } from "@/components/ui";
import { enregistrerProfil, type EtatProfil } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

type Choix = Record<string, string>;

function Groupe({ nom, legende, choix, valeur }: { nom: string; legende: string; choix: Choix; valeur?: string | null }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="libelle mb-1">{legende}</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(choix).map(([cle, libelle]) => (
          <label key={cle} className="cursor-pointer">
            <input type="radio" name={nom} value={cle} defaultChecked={valeur === cle} className="peer sr-only" />
            <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-semibold peer-checked:border-laterite peer-checked:bg-laterite peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-ift">
              {libelle}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FormulaireProfil({
  genres,
  tranches,
  statuts,
  valeurs,
}: {
  genres: Choix;
  tranches: Choix;
  statuts: Choix;
  valeurs: { genre?: string | null; trancheAge?: string | null; statut?: string | null };
}) {
  const [etat, action, enCours] = useActionState(enregistrerProfil, {} as EtatProfil);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4">
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      {etat.ok && (
        <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          Profil enregistré, merci !
        </p>
      )}
      <Groupe nom="genre" legende="Genre" choix={genres} valeur={valeurs.genre} />
      <Groupe nom="trancheAge" legende="Tranche d'âge" choix={tranches} valeur={valeurs.trancheAge} />
      <Groupe nom="statut" legende="Situation" choix={statuts} valeur={valeurs.statut} />
      <p className="text-xs text-encre-2">
        Ces réponses servent uniquement à mesurer l&apos;impact des événements de l&apos;IFT, en chiffres globaux. Elles ne sont
        jamais publiées ni transmises.
      </p>
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </BoutonPilule>
    </form>
  );
}
