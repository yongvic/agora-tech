"use client";

import { useActionState } from "react";
import { MessageErreur } from "@/components/ui";
import { annulerEvenement, type EtatAnnulation } from "../actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

// Annulation d'un événement publié par son responsable (possible jusqu'au début).
export function AnnulationResponsable({ numero }: { numero: number }) {
  const [etat, action, enCours] = useActionState(annulerEvenement, {} as EtatAnnulation);
  return (
    <details className="mt-3 rounded-2xl border-[1.5px] border-trait px-4 py-3" open={Boolean(etat.message) || undefined}>
      <summary className="cursor-pointer text-sm font-bold text-danger">Annuler l&apos;événement</summary>
      <form action={action} onSubmit={sansReinitialiser(action)} className="mt-2 grid gap-2">
        <input type="hidden" name="numero" value={numero} />
        {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
        <p className="text-xs text-encre-2">
          L&apos;événement restera visible comme « annulé », les inscriptions seront fermées, les inscrits prévenus par email et la
          salle libérée. Possible jusqu&apos;au début de l&apos;événement.
        </p>
        <button type="submit" disabled={enCours} className="min-h-11 justify-self-start rounded-full bg-danger px-4 text-sm font-bold text-white disabled:opacity-60">
          {enCours ? "Annulation…" : "Confirmer l'annulation"}
        </button>
      </form>
    </details>
  );
}
