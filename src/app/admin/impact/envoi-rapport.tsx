"use client";

import { useActionState } from "react";
import { envoyerRapportParEmail, type EtatEnvoiRapport } from "./actions";
import { sansReinitialiser, useViderApresSucces } from "@/components/envoi-formulaire";

export function EnvoiRapport({ annee }: { annee: number }) {
  const [etat, action, enCours] = useActionState(envoyerRapportParEmail, {} as EtatEnvoiRapport);
  const formulaire = useViderApresSucces(etat);
  return (
    <details className="mt-3 rounded-carte bg-surface p-4 shadow-carte">
      <summary className="cursor-pointer font-semibold">Envoyer le rapport {annee} par email</summary>
      <form ref={formulaire} action={action} onSubmit={sansReinitialiser(action)} className="mt-3 grid gap-3">
        <input type="hidden" name="annee" value={annee} />
        <label className="grid gap-1.5">
          <span className="libelle">Destinataires (5 au maximum, séparés par des virgules)</span>
          <input name="destinataires" type="text" inputMode="email" autoComplete="off" required className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3.5" />
        </label>
        <label className="grid gap-1.5">
          <span className="libelle">Mot d&apos;accompagnement (facultatif)</span>
          <textarea name="mot" rows={3} maxLength={1000} className="rounded-xl border-[1.5px] border-trait bg-surface p-3 text-[15px]" />
        </label>
        <button type="submit" disabled={enCours} className="min-h-11 justify-self-start rounded-full bg-laterite px-5 text-sm font-bold text-white disabled:opacity-60">
          {enCours ? "Envoi…" : "Envoyer le PDF"}
        </button>
        {etat.message && (
          <p role="status" className={`text-sm font-semibold ${etat.ok ? "text-succes" : "text-danger"}`}>
            {etat.message}
          </p>
        )}
      </form>
    </details>
  );
}
