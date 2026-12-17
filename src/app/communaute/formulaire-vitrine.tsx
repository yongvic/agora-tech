"use client";

import { useActionState } from "react";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, ZoneTexte } from "@/components/ui";
import { mettreAJourVitrine, type EtatVitrine } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

type Vitrine = {
  id: string;
  description: string;
  themes: string[];
  siteWeb: string | null;
  reseaux: Record<string, string>;
};

const etatInitial: EtatVitrine = {};

export function FormulaireVitrine({ c, themes }: { c: Vitrine; themes: readonly string[] }) {
  const [etat, action, enCours] = useActionState(mettreAJourVitrine, etatInitial);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-4" noValidate>
      <input type="hidden" name="communauteId" value={c.id} />
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      {etat.ok && (
        <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          Page publique mise à jour.
        </p>
      )}
      <ZoneTexte label="Présentation" name="description" rows={6} defaultValue={c.description} erreur={etat.erreurs?.description} />
      <ChoixThemes themes={themes} coches={c.themes} erreur={etat.erreurs?.themes} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Site web" name="siteWeb" type="url" placeholder="https://" defaultValue={c.siteWeb ?? ""} erreur={etat.erreurs?.siteWeb} />
        <Champ label="LinkedIn" name="linkedin" type="url" placeholder="https://" defaultValue={c.reseaux.linkedin} erreur={etat.erreurs?.linkedin} />
        <Champ label="Facebook" name="facebook" type="url" placeholder="https://" defaultValue={c.reseaux.facebook} erreur={etat.erreurs?.facebook} />
        <Champ label="X" name="x" type="url" placeholder="https://" defaultValue={c.reseaux.x} erreur={etat.erreurs?.x} />
        <Champ label="Instagram" name="instagram" type="url" placeholder="https://" defaultValue={c.reseaux.instagram} erreur={etat.erreurs?.instagram} />
        <Champ label="GitHub" name="github" type="url" placeholder="https://" defaultValue={c.reseaux.github} erreur={etat.erreurs?.github} />
        <Champ label="Groupe WhatsApp public" name="whatsapp" type="url" placeholder="https://chat.whatsapp.com/…" defaultValue={c.reseaux.whatsapp} erreur={etat.erreurs?.whatsapp} />
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer"}
      </BoutonPilule>
    </form>
  );
}
