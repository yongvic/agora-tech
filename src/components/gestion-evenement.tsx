"use client";

import { useActionState } from "react";
import { envoyerMessageAction, modifierEvenementAction, type EtatGestion } from "@/app/communaute/gestion-actions";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, ZoneTexte } from "@/components/ui";

type Evenement = { id: string; titre: string; description: string; format: string; themes: string[]; capacite: number; debut: string; fin: string };

const classeSelect = "min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-[15px]";

function Retour({ etat }: { etat: EtatGestion }) {
  if (!etat.message) return null;
  return etat.ok ? (
    <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
      {etat.message}
    </p>
  ) : (
    <MessageErreur>{etat.message}</MessageErreur>
  );
}

// Modifier un événement publié et écrire aux inscrits (avant le début). L'horaire n'est modifiable que par l'IFT.
export function GestionEvenement({ evenement: e, admin, formats, themes }: { evenement: Evenement; admin: boolean; formats: readonly string[]; themes: readonly string[] }) {
  const [etatModif, actionModif, enCoursModif] = useActionState(modifierEvenementAction, {} as EtatGestion);
  const [etatMessage, actionMessage, enCoursMessage] = useActionState(envoyerMessageAction, {} as EtatGestion);
  return (
    <div className="mt-3 grid gap-3">
      <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold">Modifier l&apos;événement</summary>
        <form action={actionModif} className="mt-3 grid gap-3">
          <input type="hidden" name="evenementId" value={e.id} />
          <Retour etat={etatModif} />
          <Champ label="Titre" name="titre" defaultValue={e.titre} required maxLength={120} erreur={etatModif.erreurs?.titre} />
          <label className="grid gap-1.5">
            <span className="etiquette">Format</span>
            <select name="format" defaultValue={e.format} className={classeSelect}>
              {formats.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <ChoixThemes themes={themes} coches={e.themes} erreur={etatModif.erreurs?.themes} />
          <ZoneTexte label="Description" name="description" defaultValue={e.description} rows={6} maxLength={3000} erreur={etatModif.erreurs?.description} />
          <Champ
            label="Capacité"
            name="capacite"
            type="number"
            min={1}
            defaultValue={e.capacite}
            erreur={etatModif.erreurs?.capacite}
            aide="En l'augmentant, la liste d'attente avance d'autant et les personnes concernées sont prévenues."
          />
          {admin ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Champ label="Début" name="debut" type="datetime-local" defaultValue={e.debut} erreur={etatModif.erreurs?.debut} />
              <Champ label="Fin" name="fin" type="datetime-local" defaultValue={e.fin} erreur={etatModif.erreurs?.fin} aide="Nouvel horaire : salle vérifiée, inscrits prévenus." />
            </div>
          ) : (
            <p className="text-xs text-encre-2">Pour changer l&apos;horaire, contacte l&apos;IFT : la salle doit être vérifiée.</p>
          )}
          <BoutonPilule type="submit" disabled={enCoursModif} className="justify-self-start">
            {enCoursModif ? "Enregistrement…" : "Enregistrer les modifications"}
          </BoutonPilule>
        </form>
      </details>

      <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold">Écrire aux inscrits</summary>
        <form action={actionMessage} className="mt-3 grid gap-3">
          <input type="hidden" name="evenementId" value={e.id} />
          <Retour etat={etatMessage} />
          <Champ label="Objet" name="sujet" required maxLength={120} placeholder="Changement de salle" erreur={etatMessage.erreurs?.sujet} />
          <ZoneTexte label="Message" name="texte" rows={4} maxLength={2000} erreur={etatMessage.erreurs?.texte} aide="Envoyé par email. Trois messages par jour au plus." />
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="attente" value="oui" className="h-5 w-5 accent-laterite" />
            Envoyer aussi à la liste d&apos;attente
          </label>
          <BoutonPilule type="submit" disabled={enCoursMessage} className="justify-self-start">
            {enCoursMessage ? "Envoi…" : "Envoyer le message"}
          </BoutonPilule>
        </form>
      </details>
    </div>
  );
}
