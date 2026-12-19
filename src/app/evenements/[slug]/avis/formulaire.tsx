"use client";

import { useActionState, useRef } from "react";
import { useBrouillon } from "@/components/brouillon";
import { BoutonPilule, MessageErreur, ZoneTexte } from "@/components/ui";
import { donnerAvis, type EtatAvis } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

type Valeurs = {
  note?: number | null;
  noteContenu?: number | null;
  noteOrganisation?: number | null;
  noteIntervenants?: number | null;
  noteLieu?: number | null;
  commentaire?: string | null;
  recommande?: boolean | null;
  retourPrive?: string | null;
};

// Note de 1 à 5 en pastilles (accessibles au clavier : ce sont des boutons radio).
function Notes({ nom, legende, valeur, requis }: { nom: string; legende: string; valeur?: number | null; requis?: boolean }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="libelle mb-1">
        {legende}
        {requis ? "" : " (facultatif)"}
      </legend>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer">
            <input type="radio" name={nom} value={n} defaultChecked={valeur === n} required={requis} className="peer sr-only" />
            <span
              aria-label={`${n} sur 5`}
              className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-trait bg-surface font-titre text-lg font-bold peer-checked:border-laterite peer-checked:bg-laterite peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-ift"
            >
              {n}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FormulaireAvis({ evenementId, valeurs, criteres, cleBrouillon }: { evenementId: string; valeurs: Valeurs; criteres: Record<string, string>; cleBrouillon: string }) {
  const [etat, action, enCours] = useActionState(donnerAvis, {} as EtatAvis);
  const formulaire = useRef<HTMLFormElement>(null);
  const { bandeau, marquerEnvoi } = useBrouillon(formulaire, cleBrouillon, { retour: etat });
  const envoyer = sansReinitialiser(action);
  return (
    <form ref={formulaire} action={action} onSubmit={(ev) => { marquerEnvoi(ev); envoyer(ev); }} className="grid gap-5">
      <input type="hidden" name="evenementId" value={evenementId} />
      {bandeau}
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <Notes nom="note" legende="Note globale" valeur={valeurs.note} requis />
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.entries(criteres).map(([cle, libelle]) => (
          <Notes key={cle} nom={cle} legende={libelle} valeur={valeurs[cle as keyof Valeurs] as number | null} />
        ))}
      </div>
      <ZoneTexte label="Ton avis (public, signé de ton prénom et de l'initiale de ton nom)" name="commentaire" rows={4} defaultValue={valeurs.commentaire ?? ""} />
      <fieldset className="grid gap-1.5">
        <legend className="libelle mb-1">Recommanderais-tu cet événement ? (facultatif)</legend>
        <div className="flex gap-2">
          {[
            ["oui", "Oui"],
            ["non", "Non"],
          ].map(([v, l]) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="recommande" value={v} defaultChecked={valeurs.recommande === (v === "oui")} className="peer sr-only" />
              <span className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait bg-surface px-5 text-sm font-semibold peer-checked:border-laterite peer-checked:bg-laterite peer-checked:text-white">
                {l}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <ZoneTexte
        label="Message privé pour l'organisateur (facultatif)"
        name="retourPrive"
        rows={3}
        defaultValue={valeurs.retourPrive ?? ""}
        aide="Visible uniquement par la communauté et l'IFT : ce qui pourrait être amélioré."
      />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Envoi…" : "Envoyer mon avis"}
      </BoutonPilule>
    </form>
  );
}
