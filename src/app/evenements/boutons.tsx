"use client";

import { useActionState } from "react";
import { BoutonPilule, MessageErreur } from "@/components/ui";
import { seDesinscrire, sInscrire, type EtatInscription } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

export function BoutonInscription({ evenementId, complet }: { evenementId: string; complet: boolean }) {
  const [etat, action, enCours] = useActionState(sInscrire, {} as EtatInscription);
  return (
    <form onSubmit={sansReinitialiser(action)} className="grid gap-2">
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
    <form onSubmit={sansReinitialiser(action)}>
      <input type="hidden" name="evenementId" value={evenementId} />
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <button type="submit" disabled={enCours} className="min-h-11 text-sm font-bold text-encre-2 underline-offset-4 hover:underline">
        {enCours ? "…" : libelle}
      </button>
    </form>
  );
}
