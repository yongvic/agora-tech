"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, MessageSucces } from "@/components/ui";
import { publierOpportunite, type EtatOpportunite } from "./actions";

const TYPES: [string, string][] = [
  ["appel_projets", "Appel à projets"],
  ["bourse", "Bourse"],
  ["residence", "Résidence"],
  ["concours", "Concours"],
  ["formation", "Formation"],
  ["autre", "Autre"],
];

export function FormulaireOpportunite({ themes }: { themes: readonly string[] }) {
  const [etat, action, enCours] = useActionState(publierOpportunite, {} as EtatOpportunite);
  const form = useRef<HTMLFormElement>(null);
  // Vider le formulaire seulement après une publication réussie (en cas d'erreur, la saisie reste).
  useEffect(() => {
    if (etat.ok) form.current?.reset();
  }, [etat]);
  const e = etat.erreurs ?? {};
  return (
    <form
      ref={form}
      onSubmit={(ev) => {
        ev.preventDefault();
        const d = new FormData(ev.currentTarget);
        startTransition(() => action(d));
      }}
      className="grid gap-4"
      noValidate
    >
      {etat.message && !etat.ok && <MessageErreur>{etat.message}</MessageErreur>}
      {etat.ok && <MessageSucces>Opportunité publiée. Elle apparaîtra aussi dans la prochaine lettre d&apos;info.</MessageSucces>}
      <Champ label="Titre" name="titre" placeholder="Appel à projets numérique 2027" erreur={e.titre} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor="type" className="etiquette">
            Type
          </label>
          <select id="type" name="type" defaultValue="appel_projets" className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3">
            {TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <Champ label="Date limite" name="dateLimite" type="date" erreur={e.dateLimite} aide="Facultatif" />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="description" className="etiquette">
          Description
        </label>
        <textarea id="description" name="description" rows={5} className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-2.5" />
        {e.description && <p className="text-xs font-semibold text-danger">{e.description}</p>}
      </div>
      <Champ label="Lien pour candidater" name="lien" type="url" placeholder="https://" erreur={e.lien} aide="Facultatif" />
      <ChoixThemes themes={themes} erreur={e.themes} />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Publication…" : "Publier"}
      </BoutonPilule>
    </form>
  );
}
