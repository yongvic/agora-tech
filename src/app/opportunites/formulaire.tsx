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

const PUBLICS: [string, string][] = [
  ["eleve", "Élèves"],
  ["etudiant", "Étudiant·es"],
  ["emploi", "En emploi"],
  ["recherche", "En recherche d'emploi"],
  ["entrepreneur", "Entrepreneur·es"],
];

export function FormulaireOpportunite({ themes, communautes = [] }: { themes: readonly string[]; communautes?: { id: string; nom: string }[] }) {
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
          <label htmlFor="opportunite-type" className="libelle">
            Type
          </label>
          <select id="opportunite-type" name="type" defaultValue="appel_projets" className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3">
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
        <label htmlFor="opportunite-description" className="libelle">
          Description
        </label>
        <textarea id="opportunite-description" name="description" rows={5} className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-2.5" />
        {e.description && <p className="text-base font-semibold text-danger">{e.description}</p>}
      </div>
      <Champ label="Lien pour candidater" name="lien" type="url" placeholder="https://" erreur={e.lien} aide="Facultatif" />
      <ChoixThemes themes={themes} erreur={e.themes} />
      <fieldset className="grid gap-2">
        <legend className="libelle">Pour qui ? (aucune case : tout le monde)</legend>
        <div className="flex flex-wrap gap-2">
          {PUBLICS.map(([v, l]) => (
            <label key={v} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-trait px-3.5 text-sm font-semibold has-[:checked]:border-laterite has-[:checked]:bg-laterite-doux">
              <input type="checkbox" name="situations" value={v} className="accent-laterite" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      {communautes.length > 0 && (
        <details className="rounded-xl border-[1.5px] border-trait p-3">
          <summary className="cursor-pointer text-sm font-bold">Réserver à certaines communautés (facultatif)</summary>
          <div className="mt-2 grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
            {communautes.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" name="communautesCiblees" value={c.id} className="accent-laterite" />
                {c.nom}
              </label>
            ))}
          </div>
          {e.communautesCiblees && <p className="text-base font-semibold text-danger">{e.communautesCiblees}</p>}
        </details>
      )}
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Publication…" : "Publier"}
      </BoutonPilule>
    </form>
  );
}
