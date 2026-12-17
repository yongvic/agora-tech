"use client";

import { useActionState, useRef, useTransition } from "react";
import { compresser } from "@/components/choix-affiche";
import { changerAfficheAction, envoyerMessageAction, modifierEvenementAction, type EtatGestion } from "@/app/communaute/gestion-actions";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, ZoneTexte } from "@/components/ui";
import { sansReinitialiser, useViderApresSucces } from "@/components/envoi-formulaire";

type Evenement = { id: string; affiche: string | null; titre: string; description: string; format: string; themes: string[]; capacite: number; debut: string; fin: string };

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

// Affiche d'un événement publié : l'image est compressée sur l'appareil puis envoyée dès qu'elle est choisie.
function AfficheEvenement({ evenement: e }: { evenement: Evenement }) {
  const [etat, action, enCours] = useActionState(changerAfficheAction, {} as EtatGestion);
  const [, demarrer] = useTransition();
  const champ = useRef<HTMLInputElement>(null);
  const envoyer = (donnees: FormData) => demarrer(() => action(donnees));
  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    const donnees = new FormData();
    donnees.set("evenementId", e.id);
    donnees.set("affiche", await compresser(fichier));
    envoyer(donnees);
    if (champ.current) champ.current.value = "";
  }
  return (
    <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3">
      <summary className="cursor-pointer text-sm font-bold">{e.affiche ? "Changer l'affiche" : "Ajouter une affiche"}</summary>
      <div className="mt-3 grid gap-3">
        <Retour etat={etat} />
        <div className="flex flex-wrap items-center gap-3">
          {e.affiche && (
            // eslint-disable-next-line @next/next/no-img-element -- affiche déjà compressée à l'envoi
            <img src={e.affiche} alt={`Affiche : ${e.titre}`} className="aspect-[4/5] w-20 rounded-xl border border-trait object-cover" />
          )}
          <label className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-bold ${enCours ? "pointer-events-none opacity-60" : ""}`}>
            {enCours ? "Envoi…" : e.affiche ? "Choisir une autre image" : "Choisir une image"}
            <input ref={champ} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(ev) => choisir(ev.target.files?.[0])} disabled={enCours} />
          </label>
          {e.affiche && (
            <button
              type="button"
              disabled={enCours}
              onClick={() => {
                const donnees = new FormData();
                donnees.set("evenementId", e.id);
                donnees.set("retirer", "1");
                envoyer(donnees);
              }}
              className="min-h-11 rounded-full px-4 text-sm font-bold text-encre-2 hover:text-encre"
            >
              Retirer
            </button>
          )}
        </div>
        <p className="text-xs text-encre-2">JPG, PNG ou WebP. Sans affiche, un visuel aux couleurs d&apos;Agora Tech est généré.</p>
      </div>
    </details>
  );
}

// Modifier un événement publié et écrire aux inscrits (avant le début). L'horaire n'est modifiable que par l'IFT.
export function GestionEvenement({ evenement: e, admin, formats, themes }: { evenement: Evenement; admin: boolean; formats: readonly string[]; themes: readonly string[] }) {
  const [etatModif, actionModif, enCoursModif] = useActionState(modifierEvenementAction, {} as EtatGestion);
  const [etatMessage, actionMessage, enCoursMessage] = useActionState(envoyerMessageAction, {} as EtatGestion);
  // Message parti : le formulaire se vide, un second clic ne renvoie pas le même email.
  const formulaireMessage = useViderApresSucces(etatMessage);
  return (
    <div className="mt-3 grid gap-3">
      <AfficheEvenement evenement={e} />
      <details className="rounded-2xl border-[1.5px] border-trait px-4 py-3">
        <summary className="cursor-pointer text-sm font-bold">Modifier l&apos;événement</summary>
        <form action={actionModif} onSubmit={sansReinitialiser(actionModif)} className="mt-3 grid gap-3">
          <input type="hidden" name="evenementId" value={e.id} />
          <Retour etat={etatModif} />
          <Champ label="Titre" name="titre" defaultValue={e.titre} required maxLength={120} erreur={etatModif.erreurs?.titre} />
          <label className="grid gap-1.5">
            <span className="libelle">Format</span>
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
        <form ref={formulaireMessage} action={actionMessage} onSubmit={sansReinitialiser(actionMessage)} className="mt-3 grid gap-3">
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
