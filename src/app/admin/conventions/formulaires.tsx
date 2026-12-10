"use client";

import { startTransition, useActionState, useState } from "react";
import { BoutonPilule, Champ, MessageErreur, MessageSucces } from "@/components/ui";
import { creerConvention, prolongerConvention, type EtatConvention } from "./actions";

const INDICATEURS: [string, string][] = [
  ["", "Pas de mesure automatique"],
  ["nb_evenements", "Événements organisés à l'IFT"],
  ["participants_uniques", "Participants uniques"],
  ["note_moyenne", "Note moyenne des avis"],
];

const classeSelect = "min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-[15px]";

function Liste({ label, name, options, defaut, erreur }: { label: string; name: string; options: [string, string][]; defaut?: string; erreur?: string }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="etiquette">
        {label}
      </label>
      <select id={name} name={name} defaultValue={defaut} className={classeSelect} aria-invalid={erreur ? true : undefined}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {erreur && <p className="text-xs font-semibold text-danger">{erreur}</p>}
    </div>
  );
}

export function FormulaireConvention({ communautes }: { communautes: { id: string; nom: string }[] }) {
  const [etat, action, enCours] = useActionState(creerConvention, {} as EtatConvention);
  // Identifiants stables des lignes d'engagement (ajout / retrait sans perdre la saisie des autres).
  const [lignes, setLignes] = useState([0, 1]);
  const [prochain, setProchain] = useState(2);
  const e = etat.erreurs ?? {};

  return (
    // Envoi sans réinitialiser le formulaire : en cas d'erreur, la saisie reste en place.
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const donnees = new FormData(ev.currentTarget);
        startTransition(() => action(donnees));
      }}
      className="mt-6 grid gap-6"
      noValidate
    >
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <div className="grid gap-4 rounded-carte bg-surface p-5 shadow-carte md:grid-cols-2">
        <Liste label="Communauté" name="communauteId" options={[["", "Choisir…"], ...communautes.map((c) => [c.id, c.nom] as [string, string])]} erreur={e.communauteId} />
        <Liste label="Statut" name="statut" options={[["active", "Active (signée)"], ["brouillon", "Brouillon (en discussion)"]]} />
        <div className="md:col-span-2">
          <Champ label="Objet" name="objet" placeholder="Accueil des rencontres mensuelles et du hackathon annuel" erreur={e.objet} />
        </div>
        <Champ label="Signée le" name="dateSignature" type="date" erreur={e.dateSignature} aide="Facultatif" />
        <Champ label="Prend effet le" name="dateEffet" type="date" erreur={e.dateEffet} />
        <Champ label="Échéance" name="dateEcheance" type="date" erreur={e.dateEcheance} aide="Alerte 60 jours avant." />
        <div className="grid gap-1.5 md:col-span-2">
          <label htmlFor="notes" className="etiquette">
            Notes internes
          </label>
          <textarea id="notes" name="notes" rows={3} className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-2.5 text-[15px]" />
        </div>
      </div>

      <section>
        <h2 className="titre text-xl">Engagements</h2>
        <p className="mt-1 text-sm text-encre-2">Ce que chaque partie promet. Avec un indicateur, la plateforme mesure seule si la cible est atteinte.</p>
        <ul className="mt-4 grid gap-3">
          {lignes.map((id, k) => (
            <li key={id} className="grid gap-3 rounded-carte bg-surface p-4 shadow-carte md:grid-cols-[10rem_1fr_14rem_7rem_auto] md:items-start">
              <Liste label="Partie" name={`partie_${k}`} options={[["communaute", "La communauté"], ["ift", "L'IFT"]]} />
              <Champ label="Engagement" name={`description_${k}`} placeholder="Organiser au moins 4 rencontres par an" erreur={e[`engagement_${k}_description`]} />
              <Liste label="Indicateur" name={`indicateur_${k}`} options={INDICATEURS} />
              <Champ label="Cible" name={`cible_${k}`} inputMode="decimal" placeholder="4" erreur={e[`engagement_${k}_cible`]} />
              <button
                type="button"
                onClick={() => setLignes((l) => l.filter((x) => x !== id))}
                className="min-h-10 self-end rounded-full px-3 text-sm font-semibold text-encre-2 md:mb-1"
                aria-label={`Retirer l'engagement ${k + 1}`}
              >
                Retirer
              </button>
            </li>
          ))}
        </ul>
        {lignes.length < 20 && (
          <button
            type="button"
            onClick={() => {
              setLignes((l) => [...l, prochain]);
              setProchain((p) => p + 1);
            }}
            className="mt-3 min-h-10 rounded-full border-[1.5px] border-trait px-4 text-sm font-bold"
          >
            + Ajouter un engagement
          </button>
        )}
      </section>

      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer la convention"}
      </BoutonPilule>
    </form>
  );
}

export function FormulaireProlonger({ numero, minimum }: { numero: number; minimum: string }) {
  const [etat, action, enCours] = useActionState(prolongerConvention, {} as EtatConvention);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="numero" value={numero} />
      <Champ label="Nouvelle échéance" name="dateEcheance" type="date" min={minimum} erreur={etat.erreurs?.dateEcheance} />
      {etat.message && !etat.erreurs && <MessageSucces>{etat.message}</MessageSucces>}
      <BoutonPilule type="submit" disabled={enCours}>
        {enCours ? "…" : "Renouveler"}
      </BoutonPilule>
    </form>
  );
}
