"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BoutonPilule, Champ, MessageErreur } from "@/components/ui";
import { connecter, inscrire, type EtatFormulaire } from "./actions";

const etatInitial: EtatFormulaire = {};

export function FormulaireInscription() {
  const [etat, action, enCours] = useActionState(inscrire, etatInitial);
  return (
    <form action={action} className="grid gap-4" noValidate>
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <Champ label="Nom complet" name="nom" autoComplete="name" required defaultValue={etat.valeurs?.nom} erreur={etat.erreurs?.nom} />
      <Champ label="Email" name="email" type="email" autoComplete="email" required defaultValue={etat.valeurs?.email} erreur={etat.erreurs?.email} />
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
        aide="Pour tes rappels et ton QR sur WhatsApp. Il ne sert pas à te connecter."
      />
      <Champ label="Mot de passe" name="motDePasse" type="password" autoComplete="new-password" required erreur={etat.erreurs?.motDePasse} aide="8 caractères minimum." />
      <div className="grid gap-1.5">
        <label className="flex items-start gap-3 text-sm leading-snug">
          <input type="checkbox" name="consentement" className="mt-0.5 h-5 w-5 accent-laterite" aria-invalid={etat.erreurs?.consentement ? true : undefined} />
          <span>
            J&apos;accepte qu&apos;Agora Tech conserve ces informations pour gérer mes inscriptions et mesurer l&apos;impact des
            événements de l&apos;IFT. Elles ne sont jamais publiées (loi togolaise n° 2019-014).
          </span>
        </label>
        {etat.erreurs?.consentement && <p className="text-xs font-semibold text-danger">{etat.erreurs.consentement}</p>}
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="mt-2 w-full">
        {enCours ? "Création…" : "Créer mon passeport"}
      </BoutonPilule>
      <p className="text-center text-sm text-encre-2">
        Déjà un compte ?{" "}
        <Link href="/connexion" className="font-bold text-lien">
          Se connecter
        </Link>
      </p>
    </form>
  );
}

export function FormulaireConnexion({ suite }: { suite?: string }) {
  const [etat, action, enCours] = useActionState(connecter, etatInitial);
  return (
    <form action={action} className="grid gap-4" noValidate>
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      {suite && <input type="hidden" name="suite" value={suite} />}
      <Champ label="Email" name="email" type="email" autoComplete="email" required defaultValue={etat.valeurs?.email} erreur={etat.erreurs?.email} />
      <Champ label="Mot de passe" name="motDePasse" type="password" autoComplete="current-password" required erreur={etat.erreurs?.motDePasse} />
      <BoutonPilule type="submit" disabled={enCours} className="mt-2 w-full">
        {enCours ? "Connexion…" : "Se connecter"}
      </BoutonPilule>
      <p className="text-center text-sm text-encre-2">
        Pas encore de passeport ?{" "}
        <Link href="/inscription" className="font-bold text-lien">
          Créer mon passeport
        </Link>
      </p>
    </form>
  );
}
