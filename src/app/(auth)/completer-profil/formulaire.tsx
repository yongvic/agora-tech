"use client";

import { useActionState } from "react";
import { BoutonPilule, Champ } from "@/components/ui";
import { completerProfil, type EtatProfilCompte } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

export function FormulaireCompleter({ nom, email, suite }: { nom: string; email: string; suite?: string }) {
  const [etat, action, enCours] = useActionState(completerProfil, {} as EtatProfilCompte);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4" noValidate>
      {suite && <input type="hidden" name="suite" value={suite} />}
      <p className="rounded-xl bg-surface px-4 py-3 text-sm shadow-carte">
        <b>{nom}</b>
        <span className="block text-encre-2">{email}</span>
      </p>
      <Champ
        label="Téléphone"
        name="telephone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="+228 90 00 00 00"
        required
        defaultValue={etat.valeurs?.telephone}
        erreur={etat.erreurs?.telephone}
        aide="Pour tes rappels et ton QR sur WhatsApp."
      />
      <div className="grid gap-1.5">
        <label className="flex items-start gap-3 text-sm leading-snug">
          <input type="checkbox" name="consentement" className="mt-0.5 h-5 w-5 accent-laterite" />
          <span>
            J&apos;accepte qu&apos;Agora Tech conserve ces informations pour gérer mes inscriptions et mesurer l&apos;impact des
            événements de l&apos;IFT. Elles ne sont jamais publiées (loi togolaise n° 2019-014,{" "}
            <a href="/confidentialite" target="_blank" className="underline">
              politique de confidentialité
            </a>
            ).
          </span>
        </label>
        {etat.erreurs?.consentement && <p className="text-base font-semibold text-danger">{etat.erreurs.consentement}</p>}
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="w-full">
        {enCours ? "Enregistrement…" : "Terminer"}
      </BoutonPilule>
    </form>
  );
}
