"use client";

import { useActionState } from "react";
import { renvoyerVerification, type EtatFormulaire } from "@/app/(auth)/actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

// Bandeau « email non confirmé » de Mon espace, avec renvoi du lien.
export function BandeauVerification({ email }: { email: string }) {
  const [etat, action, enCours] = useActionState(renvoyerVerification, {} as EtatFormulaire);
  return (
    <div className="rounded-carte bg-alerte-doux p-4 text-sm">
      <b className="block">Confirme ton adresse email</b>
      <p className="mt-1">
        {email} n&apos;est pas encore confirmée. La confirmation te relie à ta communauté et permet de te connecter avec Google.
      </p>
      {etat.ok ? (
        <p className="mt-2 font-semibold">Lien envoyé. Pense à vérifier tes courriers indésirables.</p>
      ) : (
        <form action={action} onSubmit={sansReinitialiser(action)} className="mt-2">
          {etat.message && <p className="mb-2 font-semibold text-danger">{etat.message}</p>}
          <button type="submit" disabled={enCours} className="min-h-11 rounded-full bg-bloc px-4 font-bold text-sur-bloc disabled:opacity-60">
            {enCours ? "Envoi…" : "Recevoir le lien de confirmation"}
          </button>
        </form>
      )}
    </div>
  );
}
