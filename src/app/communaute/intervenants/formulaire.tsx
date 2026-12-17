"use client";

import { useActionState } from "react";
import { BoutonPilule, Champ, MessageErreur, ZoneTexte } from "@/components/ui";
import { creerIntervenant, type EtatIntervenant } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

export function FormulaireIntervenant({ communautes, admin }: { communautes: { id: string; nom: string }[]; admin: boolean }) {
  const [etat, action, enCours] = useActionState(creerIntervenant, {} as EtatIntervenant);
  const e = etat.erreurs ?? {};
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-3" noValidate key={etat.ok ? etat.message : "form"}>
      {etat.message && !etat.ok && <MessageErreur>{etat.message}</MessageErreur>}
      {etat.ok && (
        <div role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          {etat.message}
          {etat.lienDemo && (
            <span className="mt-1 block font-normal">
              Démonstration : aucun email ne part. Joue le rôle de l&apos;intervenant :{" "}
              <a href={etat.lienDemo} className="font-bold text-lien">
                ouvrir son lien d&apos;accord
              </a>
            </span>
          )}
        </div>
      )}
      {(communautes.length > 1 || admin) && (
        <label className="grid gap-1.5">
          <span className="libelle">Communauté</span>
          <select name="communauteId" defaultValue={communautes[0]?.id ?? ""} className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3.5">
            {admin && <option value="">Institut français du Togo</option>}
            {communautes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </select>
        </label>
      )}
      {communautes.length === 1 && !admin && <input type="hidden" name="communauteId" value={communautes[0].id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom complet" name="nom" required autoComplete="off" erreur={e.nom} />
        <Champ label="Email (jamais affiché)" name="email" type="email" required autoComplete="off" erreur={e.email} />
      </div>
      <Champ label="Fonction (facultatif)" name="fonction" placeholder="Ex. : développeuse mobile chez …" erreur={e.fonction} />
      <ZoneTexte label="Présentation" name="bio" rows={4} required aide="Son parcours et ce qu'elle partage en atelier, en 2 à 5 phrases." erreur={e.bio} />
      <Champ label="Sujets" name="sujets" required placeholder="Flutter, design d'interface, cybersécurité" aide="Séparés par des virgules, 8 au maximum." erreur={e.sujets} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Champ label="LinkedIn (facultatif)" name="linkedin" type="url" placeholder="https://" erreur={e.linkedin} />
        <Champ label="GitHub (facultatif)" name="github" type="url" placeholder="https://" erreur={e.github} />
        <Champ label="Site (facultatif)" name="site" type="url" placeholder="https://" erreur={e.site} />
      </div>
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Envoi…" : "Créer la fiche et demander son accord"}
      </BoutonPilule>
    </form>
  );
}
