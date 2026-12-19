"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, MessageSucces, ZoneTexte } from "@/components/ui";
import { candidater, type EtatCandidature } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

const etatInitial: EtatCandidature = {};
const RESEAUX_FORM = ["linkedin", "facebook", "x", "instagram", "github", "whatsapp"];

export function FormulaireCandidature({ themes }: { themes: readonly string[] }) {
  const [etat, action, enCours] = useActionState(candidater, etatInitial);
  const v = (k: string) => (typeof etat.valeurs?.[k] === "string" ? (etat.valeurs[k] as string) : undefined);

  if (etat.ok) {
    return (
      <MessageSucces>
        <p className="etiquette">Candidature envoyée</p>
        <p className="titre mt-2 text-2xl">
          Merci, c&apos;est <em>reçu</em>
        </p>
        <p className="mt-2 text-sm text-encre-2">
          L&apos;IFT va examiner la candidature. Pour gérer la page de ta communauté une fois validée,{" "}
          <Link href="/inscription" className="font-bold text-lien">
            crée ton passeport
          </Link>{" "}
          avec la même adresse email et le même téléphone que ceux du responsable : l&apos;IFT confirmera le lien.
        </p>
      </MessageSucces>
    );
  }

  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-5" noValidate>
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      {/* Champ piège pour les robots : invisible et ignoré par les lecteurs d'écran. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Ne pas remplir
          <input type="text" name="site_internet" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Champ label="Nom de la communauté" name="nom" required defaultValue={v("nom")} erreur={etat.erreurs?.nom} />
        <Champ label="Site web (facultatif)" name="siteWeb" type="url" placeholder="https://" defaultValue={v("siteWeb")} erreur={etat.erreurs?.siteWeb} />
      </div>
      <ZoneTexte
        label="Présentation"
        name="description"
        required
        defaultValue={v("description")}
        erreur={etat.erreurs?.description}
        aide="Ce que fait la communauté, pour qui, depuis quand. Elle sera visible sur sa page publique."
      />
      <ChoixThemes themes={themes} coches={Array.isArray(etat.valeurs?.themes) ? etat.valeurs.themes : []} erreur={etat.erreurs?.themes} />

      {/* Ouvert d'office si un réseau a été saisi ou contient une erreur, pour que l'erreur soit visible. */}
      <details
        open={RESEAUX_FORM.some((r) => v(r) || etat.erreurs?.[r]) || undefined}
        className="rounded-xl border-[1.5px] border-trait bg-surface px-4 py-3"
      >
        <summary className="cursor-pointer text-sm font-semibold">Réseaux sociaux (facultatif)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Champ label="LinkedIn" name="linkedin" type="url" placeholder="https://" defaultValue={v("linkedin")} erreur={etat.erreurs?.linkedin} />
          <Champ label="Facebook" name="facebook" type="url" placeholder="https://" defaultValue={v("facebook")} erreur={etat.erreurs?.facebook} />
          <Champ label="X" name="x" type="url" placeholder="https://" defaultValue={v("x")} erreur={etat.erreurs?.x} />
          <Champ label="Instagram" name="instagram" type="url" placeholder="https://" defaultValue={v("instagram")} erreur={etat.erreurs?.instagram} />
          <Champ label="GitHub" name="github" type="url" placeholder="https://" defaultValue={v("github")} erreur={etat.erreurs?.github} />
          <Champ label="Groupe WhatsApp public" name="whatsapp" type="url" placeholder="https://chat.whatsapp.com/…" defaultValue={v("whatsapp")} erreur={etat.erreurs?.whatsapp} />
        </div>
      </details>

      <p className="etiquette -mb-2">Responsable</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Champ label="Nom complet" name="contactNom" autoComplete="name" required defaultValue={v("contactNom")} erreur={etat.erreurs?.contactNom} />
        <Champ label="Email" name="contactEmail" type="email" autoComplete="email" required defaultValue={v("contactEmail")} erreur={etat.erreurs?.contactEmail} />
        <Champ label="Téléphone" name="contactTelephone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+228 90 00 00 00" required defaultValue={v("contactTelephone")} erreur={etat.erreurs?.contactTelephone} />
      </div>

      <div className="grid gap-1.5">
        <label className="flex items-start gap-3 text-sm leading-snug">
          <input type="checkbox" name="consentement" className="mt-0.5 h-5 w-5 accent-laterite" aria-invalid={etat.erreurs?.consentement ? true : undefined} />
          <span>
            J&apos;accepte que l&apos;IFT utilise ces coordonnées pour traiter la candidature. Le nom de la communauté, sa
            présentation et ses réseaux seront publics après validation ; les coordonnées du responsable restent privées.
          </span>
        </label>
        {etat.erreurs?.consentement && <p className="text-base font-semibold text-danger">{etat.erreurs.consentement}</p>}
      </div>

      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Envoi…" : "Envoyer la candidature"}
      </BoutonPilule>
    </form>
  );
}
