"use client";

import { useActionState } from "react";
import { BoutonPilule, MessageErreur } from "@/components/ui";
import { seDesinscrire, sInscrire, type EtatInscription } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

export function BoutonInscription({ evenementId, complet }: { evenementId: string; complet: boolean }) {
  const [etat, action, enCours] = useActionState(sInscrire, {} as EtatInscription);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-2">
      <input type="hidden" name="evenementId" value={evenementId} />
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <BoutonPilule type="submit" disabled={enCours} className="w-full">
        {enCours ? "Inscription…" : complet ? "Rejoindre la liste d'attente" : "S'inscrire"}
      </BoutonPilule>
    </form>
  );
}

export function BoutonDesinscription({ evenementId, libelle }: { evenementId: string; libelle: string }) {
  const [etat, action, enCours] = useActionState(seDesinscrire, {} as EtatInscription);
  return (
    <details open={Boolean(etat.message) || undefined}>
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold text-encre-2 underline-offset-4 hover:underline">{libelle}</summary>
      <form action={action} onSubmit={sansReinitialiser(action)} className="mt-2 grid justify-items-start gap-2">
        <input type="hidden" name="evenementId" value={evenementId} />
        {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
        <p className="text-sm text-encre-2">Tu pourras te réinscrire ensuite seulement s&apos;il reste de la place.</p>
        <button type="submit" disabled={enCours} className="min-h-11 rounded-full border-[1.5px] border-danger px-4 text-sm font-bold text-danger disabled:opacity-60">
          {enCours ? "Un instant…" : "Oui, confirmer"}
        </button>
      </form>
    </details>
  );
}
