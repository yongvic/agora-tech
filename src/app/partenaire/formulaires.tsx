"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { BoutonPilule, Champ, MessageErreur, MessageSucces } from "@/components/ui";
import { candidaterPartenaire, proposerSoutien, type EtatPartenaire } from "./actions";

const zone = "rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-2.5";

// Envoi sans réinitialiser : en cas d'erreur, la saisie reste.
function envoyer(action: (d: FormData) => void) {
  return (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const d = new FormData(ev.currentTarget);
    startTransition(() => action(d));
  };
}

export function FormulaireCandidature() {
  const [etat, action, enCours] = useActionState(candidaterPartenaire, {} as EtatPartenaire);
  const e = etat.erreurs ?? {};
  if (etat.ok) return <MessageSucces>Candidature envoyée. L&apos;IFT l&apos;examine et vous répond par email.</MessageSucces>;
  return (
    <form onSubmit={envoyer(action)} className="grid gap-4" noValidate>
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <Champ label="Organisation" name="nom" placeholder="Nom de l'entreprise ou de la fondation" erreur={e.nom} />
      <Champ label="Secteur" name="secteur" placeholder="Télécoms, banque, ONG, école..." erreur={e.secteur} />
      <Champ label="Site web" name="siteWeb" type="url" placeholder="https://" erreur={e.siteWeb} aide="Facultatif" />
      <div className="grid gap-1.5">
        <label htmlFor="description" className="libelle">
          Présentation et soutien envisagé
        </label>
        <textarea id="description" name="description" rows={5} className={zone} />
        {e.description && <p className="text-base font-semibold text-danger">{e.description}</p>}
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Envoi…" : "Envoyer la candidature"}
      </BoutonPilule>
    </form>
  );
}

export function FormulaireSoutien({ communautes, types }: { communautes: { id: string; nom: string }[]; types: [string, string][] }) {
  const [etat, action, enCours] = useActionState(proposerSoutien, {} as EtatPartenaire);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (etat.ok) form.current?.reset();
  }, [etat]);
  const e = etat.erreurs ?? {};
  return (
    <form ref={form} onSubmit={envoyer(action)} className="grid gap-4" noValidate>
      {etat.message && !etat.ok && <MessageErreur>{etat.message}</MessageErreur>}
      {etat.ok && <MessageSucces>Proposition envoyée aux responsables de la communauté.</MessageSucces>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label htmlFor="communauteId" className="libelle">
            Communauté
          </label>
          <select id="communauteId" name="communauteId" defaultValue="" className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3">
            <option value="">Choisir…</option>
            {communautes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
          {e.communauteId && <p className="text-base font-semibold text-danger">{e.communauteId}</p>}
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="soutien-type" className="libelle">
            Type de soutien
          </label>
          <select id="soutien-type" name="type" defaultValue="financement" className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3">
            {types.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="soutien-message" className="libelle">
          Message
        </label>
        <textarea id="soutien-message" name="message" rows={4} className={zone} placeholder="Ce que vous proposez, pour quel type d'événement, à quelles conditions." />
        {e.message && <p className="text-base font-semibold text-danger">{e.message}</p>}
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Envoi…" : "Envoyer la proposition"}
      </BoutonPilule>
    </form>
  );
}
