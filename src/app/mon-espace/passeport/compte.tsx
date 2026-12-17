"use client";

import { useActionState } from "react";
import { viderPagesHorsLigne } from "@/components/service-worker";
import { BoutonPilule, Champ, MessageErreur } from "@/components/ui";
import { modifierMesCoordonnees, supprimerMonCompte, type EtatCoordonnees } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

export function FormulaireCoordonnees({ nom, telephone, email }: { nom: string; telephone: string; email: string }) {
  const [etat, action, enCours] = useActionState(modifierMesCoordonnees, {} as EtatCoordonnees);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-3">
      {etat.message && (etat.ok ? <p role="status" className="text-sm font-semibold text-succes">{etat.message}</p> : <MessageErreur>{etat.message}</MessageErreur>)}
      <Champ label="Nom complet" name="nom" defaultValue={nom} autoComplete="name" required erreur={etat.erreurs?.nom} aide="Les attestations déjà reçues gardent le nom du jour de l'événement." />
      <Champ label="Téléphone" name="telephone" type="tel" inputMode="tel" defaultValue={telephone} autoComplete="tel" required erreur={etat.erreurs?.telephone} />
      <p className="text-xs text-encre-2">Email : {email} (il sert à te connecter et ne se change pas ici).</p>
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </BoutonPilule>
    </form>
  );
}

export function SuppressionCompte() {
  const [etat, action, enCours] = useActionState(async (e: EtatCoordonnees, formData: FormData) => {
    // Les pages gardées hors ligne (passeport) ne doivent pas survivre au compte.
    if (String(formData.get("confirmation") ?? "").trim().toUpperCase() === "SUPPRIMER") await viderPagesHorsLigne();
    return supprimerMonCompte(e, formData);
  }, {} as EtatCoordonnees);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-bold text-danger">Supprimer mon compte</summary>
      <form action={action} onSubmit={sansReinitialiser(action)} className="mt-3 grid gap-3">
        {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
        <p className="text-encre-2">
          Ton nom, ton email, ton téléphone, tes attestations et ton QR sont effacés, et tes inscriptions à venir annulées. Tes présences
          passées restent comptées dans les chiffres des communautés, sans ton nom. C&apos;est définitif.
        </p>
        <Champ label="Tape SUPPRIMER pour confirmer" name="confirmation" autoComplete="off" erreur={etat.erreurs?.confirmation} />
        <button type="submit" disabled={enCours} className="min-h-11 justify-self-start rounded-full bg-danger px-5 font-bold text-white disabled:opacity-60">
          {enCours ? "Suppression…" : "Supprimer définitivement"}
        </button>
      </form>
    </details>
  );
}
