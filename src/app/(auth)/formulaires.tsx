"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BoutonPilule, Champ, MessageErreur, MessageSucces } from "@/components/ui";
import { connecter, demanderReinitialisation, inscrire, reinitialiser, type EtatFormulaire } from "./actions";
import { avecSuite } from "@/lib/retour-auth";
import { sansReinitialiser } from "@/components/envoi-formulaire";

const etatInitial: EtatFormulaire = {};

export function FormulaireInscription({ suite }: { suite?: string }) {
  const [etat, action, enCours] = useActionState(inscrire, etatInitial);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4" noValidate>
      {suite && <input type="hidden" name="suite" value={suite} />}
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
            événements de l&apos;IFT. Elles ne sont jamais publiées (loi togolaise n° 2019-014,{" "}
            <a href="/confidentialite" target="_blank" className="underline">
              politique de confidentialité
            </a>
            ).
          </span>
        </label>
        {etat.erreurs?.consentement && <p className="text-base font-semibold text-danger">{etat.erreurs.consentement}</p>}
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="mt-2 w-full">
        {enCours ? "Création…" : "Créer mon passeport"}
      </BoutonPilule>
      <p className="text-center text-sm text-encre-2">
        Déjà un compte ?{" "}
        <Link href={avecSuite("/connexion", suite)} className="font-bold text-lien">
          Se connecter
        </Link>
      </p>
    </form>
  );
}

export function FormulaireConnexion({ suite }: { suite?: string }) {
  const [etat, action, enCours] = useActionState(connecter, etatInitial);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4" noValidate>
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      {suite && <input type="hidden" name="suite" value={suite} />}
      <Champ label="Email" name="email" type="email" autoComplete="email" required defaultValue={etat.valeurs?.email} erreur={etat.erreurs?.email} />
      <Champ label="Mot de passe" name="motDePasse" type="password" autoComplete="current-password" required erreur={etat.erreurs?.motDePasse} />
      <Link href="/mot-de-passe-oublie" className="-mt-2 inline-flex min-h-11 items-center justify-self-end text-sm font-bold text-lien">
        Mot de passe oublié ?
      </Link>
      <BoutonPilule type="submit" disabled={enCours} className="w-full">
        {enCours ? "Connexion…" : "Se connecter"}
      </BoutonPilule>
      <p className="text-center text-sm text-encre-2">
        Pas encore de passeport ?{" "}
        <Link href={avecSuite("/inscription", suite)} className="font-bold text-lien">
          Créer mon passeport
        </Link>
      </p>
    </form>
  );
}

export function FormulaireMotDePasseOublie() {
  const [etat, action, enCours] = useActionState(demanderReinitialisation, etatInitial);
  if (etat.ok) {
    return (
      <MessageSucces>
        <b className="block">Regarde tes emails</b>
        <span className="mt-1 block text-sm text-encre-2">
          Si un passeport existe pour {etat.valeurs?.email}, un lien vient de partir. Il est valable une heure. Pense à vérifier tes
          courriers indésirables.
        </span>
      </MessageSucces>
    );
  }
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4" noValidate>
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <Champ label="Email du passeport" name="email" type="email" autoComplete="email" required defaultValue={etat.valeurs?.email} erreur={etat.erreurs?.email} />
      <BoutonPilule type="submit" disabled={enCours} className="mt-2 w-full">
        {enCours ? "Envoi…" : "Recevoir un lien"}
      </BoutonPilule>
      <p className="text-center text-sm text-encre-2">
        <Link href="/connexion" className="font-bold text-lien">
          Retour à la connexion
        </Link>
      </p>
    </form>
  );
}

export function FormulaireNouveauMotDePasse({ jeton }: { jeton: string }) {
  const [etat, action, enCours] = useActionState(reinitialiser, etatInitial);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4" noValidate>
      {(etat.message || etat.erreurs?.jeton) && (
        <MessageErreur>
          {etat.message ?? etat.erreurs?.jeton}{" "}
          <Link href="/mot-de-passe-oublie" className="font-bold underline">
            Nouveau lien
          </Link>
        </MessageErreur>
      )}
      <input type="hidden" name="jeton" value={jeton} />
      <Champ label="Nouveau mot de passe" name="motDePasse" type="password" autoComplete="new-password" required erreur={etat.erreurs?.motDePasse} aide="8 caractères minimum." />
      <Champ label="Le même, une seconde fois" name="confirmation" type="password" autoComplete="new-password" required erreur={etat.erreurs?.confirmation} />
      <BoutonPilule type="submit" disabled={enCours} className="mt-2 w-full">
        {enCours ? "Enregistrement…" : "Enregistrer mon mot de passe"}
      </BoutonPilule>
    </form>
  );
}

export function BoutonGoogle({ suite, action }: { suite?: string; action: (formData: FormData) => Promise<void> }) {
  return (
    <form action={action} onSubmit={sansReinitialiser(action)}>
      {suite && <input type="hidden" name="suite" value={suite} />}
      <button
        type="submit"
        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-full border-[1.5px] border-trait bg-surface px-5 font-bold"
      >
        <svg aria-hidden viewBox="0 0 48 48" className="h-5 w-5">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continuer avec Google
      </button>
    </form>
  );
}

export function Separateur() {
  return (
    <p className="my-5 flex items-center gap-3 font-mono text-xs uppercase text-encre-2">
      <span className="h-px flex-1 bg-trait" />
      ou
      <span className="h-px flex-1 bg-trait" />
    </p>
  );
}
