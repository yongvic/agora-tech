"use client";

import { useActionState } from "react";
import { MessageErreur } from "@/components/ui";
import { annulerEvenementAdmin, proposerCreneau, refuserDemande, validerDemande, type EtatDecision } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

const init: EtatDecision = {};

// Les trois décisions de l'IFT sur une demande en attente (A-02).
export function Decisions({ id, debutDefaut, finDefaut, conflit }: { id: string; debutDefaut: string; finDefaut: string; conflit: boolean }) {
  const [eValider, aValider, pValider] = useActionState(validerDemande, init);
  const [eRefus, aRefus, pRefus] = useActionState(refuserDemande, init);
  const [eCreneau, aCreneau, pCreneau] = useActionState(proposerCreneau, init);
  // Chaque formulaire affiche son propre retour : un ancien message ne reste pas affiché après une autre action.
  return (
    <div className="grid gap-3">
      <form action={aValider} onSubmit={sansReinitialiser(aValider)} className="grid gap-2">
        {eValider.message && <MessageErreur>{eValider.message}</MessageErreur>}
        <input type="hidden" name="id" value={id} />
        <button
          type="submit"
          disabled={pValider || conflit}
          className="min-h-12 w-full rounded-full bg-laterite px-5 font-bold text-white shadow-action disabled:opacity-50"
        >
          {pValider ? "Validation…" : "Valider et publier"}
        </button>
        {conflit && <p className="mt-1 text-base font-semibold text-danger">Créneau en conflit : proposez un autre créneau.</p>}
      </form>

      <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3" open={conflit || undefined}>
        <summary className="cursor-pointer text-sm font-bold">Proposer un autre créneau</summary>
        <form action={aCreneau} onSubmit={sansReinitialiser(aCreneau)} className="mt-3 grid gap-2">
          <input type="hidden" name="id" value={id} />
          {eCreneau.message && <MessageErreur>{eCreneau.message}</MessageErreur>}
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1">
              <span className="libelle">Début</span>
              <input type="datetime-local" name="debut" defaultValue={debutDefaut} required className="min-h-11 rounded-xl border-[1.5px] border-trait bg-surface px-2" />
            </label>
            <label className="grid gap-1">
              <span className="libelle">Fin</span>
              <input type="datetime-local" name="fin" defaultValue={finDefaut} required className="min-h-11 rounded-xl border-[1.5px] border-trait bg-surface px-2" />
            </label>
          </div>
          <label className="grid gap-1">
            <span className="libelle">Message (facultatif)</span>
            <textarea name="message" rows={2} maxLength={500} className="rounded-xl border-[1.5px] border-trait bg-surface p-2 text-sm" />
          </label>
          <button type="submit" disabled={pCreneau} className="min-h-11 rounded-full bg-bloc px-4 text-sm font-bold text-sur-bloc">
            {pCreneau ? "Envoi…" : "Envoyer la proposition"}
          </button>
        </form>
      </details>

      <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold text-danger">Refuser avec motif</summary>
        <form action={aRefus} onSubmit={sansReinitialiser(aRefus)} className="mt-3 grid gap-2">
          <input type="hidden" name="id" value={id} />
          {eRefus.message && <MessageErreur>{eRefus.message}</MessageErreur>}
          <label className="grid gap-1">
            <span className="libelle">Motif (visible par la communauté)</span>
            <textarea name="motif" rows={3} required maxLength={500} className="rounded-xl border-[1.5px] border-trait bg-surface p-2 text-sm" />
          </label>
          <button type="submit" disabled={pRefus} className="min-h-11 rounded-full bg-danger px-4 text-sm font-bold text-white">
            {pRefus ? "Envoi…" : "Confirmer le refus"}
          </button>
        </form>
      </details>
    </div>
  );
}

// Annulation d'un événement publié par l'IFT. Une fois l'événement commencé, le motif est obligatoire.
export function AnnulationAdmin({ id, commence }: { id: string; commence: boolean }) {
  const [etat, action, enCours] = useActionState(annulerEvenementAdmin, init);
  return (
    <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3" open={Boolean(etat.message) || undefined}>
      <summary className="cursor-pointer text-sm font-bold text-danger">Annuler l&apos;événement</summary>
      <form action={action} onSubmit={sansReinitialiser(action)} className="mt-2 grid gap-2">
        <input type="hidden" name="id" value={id} />
        {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
        <p className="text-xs text-encre-2">
          {commence
            ? "L'événement a commencé : les attestations des présents ne seront plus valables et les présences sortiront des chiffres d'impact."
            : "L'événement restera visible comme « annulé », les inscriptions seront fermées et la salle libérée."}
        </p>
        <label className="grid gap-1">
          <span className="libelle">Motif{commence ? " (obligatoire)" : " (facultatif)"}</span>
          <textarea name="motif" rows={2} maxLength={500} required={commence} className="rounded-xl border-[1.5px] border-trait bg-surface p-2 text-sm" />
        </label>
        <button type="submit" disabled={enCours} className="min-h-11 rounded-full bg-danger px-4 text-sm font-bold text-white disabled:opacity-60">
          {enCours ? "Annulation…" : "Confirmer l'annulation"}
        </button>
      </form>
    </details>
  );
}
