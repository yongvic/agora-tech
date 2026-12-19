"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ChoixAffiche } from "@/components/choix-affiche";
import { CollerMessage } from "@/components/coller-message";
import type { ChampsAffiche } from "@/lib/ia/champs-affiche";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, ZoneTexte } from "@/components/ui";
import { creerDemande, creneauxPris, envoyerAffiche, lireMessage, type EtatDemande } from "../actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";
import { useBrouillon } from "@/components/brouillon";

type Option = { id: string; libelle: string };
type SalleOption = { id: string; nom: string; capacite: number; equipements: string[] };

const classeSelect = "min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-[15px] aria-invalid:border-danger";

function Etape({ numero, titre, children }: { numero: number; titre: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 rounded-carte bg-surface p-5 shadow-carte">
      <legend className="sr-only">{titre}</legend>
      <p aria-hidden className="flex items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-laterite font-mono text-sm font-bold text-white">{numero}</span>
        <span className="font-titre text-xl font-bold uppercase">{titre}</span>
      </p>
      {children}
    </fieldset>
  );
}

export function FormulaireDemande({
  communautes,
  salles,
  formats,
  themes,
  affiches,
  cleBrouillon,
}: {
  communautes: Option[];
  salles: SalleOption[];
  formats: readonly string[];
  themes: readonly string[];
  affiches: { stockage: boolean; ia: boolean };
  cleBrouillon: string;
}) {
  const formulaire = useRef<HTMLFormElement>(null);
  const [etat, action, enCours] = useActionState(creerDemande, {} as EtatDemande);
  // Brouillon sur l'appareil (D6) : la demande survit à un onglet fermé ou à une session expirée.
  const { bandeau, marquerEnvoi } = useBrouillon(formulaire, cleBrouillon, { retour: etat });
  const envoyer = sansReinitialiser(action);
  // Après une erreur, React remet le formulaire à zéro : les listes déroulantes sont recréées (clé)
  // avec la valeur envoyée, pour que la saisie ne soit pas perdue.
  const v = (k: string) => (typeof etat.valeurs?.[k] === "string" ? (etat.valeurs[k] as string) : undefined);
  const [salleId, setSalleId] = useState(v("salleId") ?? "");
  const salle = salles.find((s) => s.id === salleId);
  // Créneaux déjà pris de la salle choisie, le jour choisi : le conflit se voit avant l'envoi, pas après.
  const [debut, setDebut] = useState(v("debut") ?? "");
  const jour = debut.slice(0, 10);
  const [pris, setPris] = useState<{ cle: string; creneaux: Awaited<ReturnType<typeof creneauxPris>> } | null>(null);
  useEffect(() => {
    if (!salleId || !/^\d{4}-\d{2}-\d{2}$/.test(jour)) return;
    let actif = true;
    creneauxPris(salleId, jour)
      .then((c) => actif && setPris({ cle: `${salleId}|${jour}`, creneaux: c }))
      .catch(() => actif && setPris(null));
    return () => {
      actif = false;
    };
  }, [salleId, jour]);
  const creneaux = pris?.cle === `${salleId}|${jour}` ? pris.creneaux : null;

  // Champs lus sur l'affiche : seuls les champs encore vides sont remplis, jamais ce que la personne a tapé.
  function remplirDepuisAffiche(champs: ChampsAffiche): string[] {
    const f = formulaire.current;
    if (!f) return [];
    const remplis: string[] = [];
    const poser = (nom: string, valeur: string | undefined, libelle: string) => {
      const el = f.elements.namedItem(nom) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (!valeur || !el || el.value) return;
      el.value = valeur;
      remplis.push(libelle);
    };
    poser("titre", champs.titre, "titre");
    poser("debut", champs.debut, "date et heure");
    if (champs.debut && (f.elements.namedItem("debut") as HTMLInputElement | null)?.value === champs.debut) setDebut(champs.debut);
    poser("fin", champs.fin, "fin");
    poser("format", champs.format, "format");
    poser("capacite", champs.capacite, "places");
    poser("description", champs.description, "description");
    const cases = [...f.querySelectorAll<HTMLInputElement>('input[name="themes"]')];
    if (champs.themes?.length && !cases.some((c) => c.checked)) {
      for (const c of cases) c.checked = champs.themes.includes(c.value);
      remplis.push("thèmes");
    }
    return remplis;
  }

  return (
    <form ref={formulaire} action={action} onSubmit={(ev) => { marquerEnvoi(ev); envoyer(ev); }} className="grid gap-4" noValidate>
      {bandeau}
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}

      {affiches.stockage && (
        <Etape numero={1} titre="L'affiche (facultatif)">
          <ChoixAffiche urlInitiale={v("affiche") || undefined} envoyer={envoyerAffiche} onChamps={remplirDepuisAffiche} iaActive={affiches.ia} />
          <p className="text-xs text-encre-2">
            Elle illustre l&apos;événement sur l&apos;agenda et dans les partages WhatsApp. Sans affiche, un visuel aux couleurs de ta communauté est créé.
          </p>
        </Etape>
      )}

      {affiches.ia && <CollerMessage lire={lireMessage} onChamps={remplirDepuisAffiche} />}

      <Etape numero={affiches.stockage ? 2 : 1} titre="Date et salle">
        {communautes.length > 1 ? (
          <div className="grid gap-1.5">
            <label htmlFor="communauteId" className="libelle">Communauté</label>
            <select key={`c-${v("communauteId") ?? ""}`} id="communauteId" name="communauteId" defaultValue={v("communauteId")} className={classeSelect}>
              {communautes.map((c) => (
                <option key={c.id} value={c.id}>{c.libelle}</option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="communauteId" value={communautes[0]?.id ?? ""} />
        )}
        <div className="grid gap-1.5">
          <label htmlFor="salleId" className="libelle">Salle</label>
          <select
            key={`s-${v("salleId") ?? ""}`}
            id="salleId"
            name="salleId"
            defaultValue={v("salleId") ?? ""}
            onChange={(e) => setSalleId(e.target.value)}
            aria-invalid={etat.erreurs?.salleId ? true : undefined}
            className={classeSelect}
          >
            <option value="">Choisir une salle…</option>
            {salles.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom} · {s.capacite} places
              </option>
            ))}
          </select>
          {salle && salle.equipements.length > 0 && <p className="text-xs text-encre-2">Équipements : {salle.equipements.join(", ")}</p>}
          {etat.erreurs?.salleId && <p className="text-base font-semibold text-danger">{etat.erreurs.salleId}</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Champ label="Début" name="debut" type="datetime-local" required defaultValue={v("debut")} onChange={(e) => setDebut(e.target.value)} erreur={etat.erreurs?.debut} />
          <Champ label="Fin" name="fin" type="datetime-local" required defaultValue={v("fin")} erreur={etat.erreurs?.fin} />
          <Champ label="Montage (facultatif)" name="montageDebut" type="datetime-local" defaultValue={v("montageDebut")} erreur={etat.erreurs?.montageDebut} aide="Arrivée pour installer la salle." />
        </div>
        {salle && creneaux && (
          <div role="status" className={`rounded-xl px-3.5 py-2.5 text-sm ${creneaux.length ? "bg-alerte-doux" : "bg-ift-doux"}`}>
            {creneaux.length === 0 ? (
              <>{salle.nom} est libre toute la journée.</>
            ) : (
              <>
                <b>{salle.nom} ce jour-là :</b>{" "}
                {creneaux.map((c) => `${c.debut} à ${c.fin} (${c.statut === "reservee" ? "réservée" : "demande en examen"})`).join(", ")}. Choisis un horaire en dehors
                des créneaux réservés.
              </>
            )}
          </div>
        )}
        <p className="text-xs text-encre-2">Heures de Lomé. Demande au moins 24 h à l&apos;avance.</p>
      </Etape>

      <Etape numero={affiches.stockage ? 3 : 2} titre="L'événement">
        <Champ label="Titre" name="titre" required defaultValue={v("titre")} erreur={etat.erreurs?.titre} />
        <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
          <div className="grid gap-1.5">
            <label htmlFor="format" className="libelle">Format</label>
            <select key={`f-${v("format") ?? ""}`} id="format" name="format" defaultValue={v("format") ?? ""} aria-invalid={etat.erreurs?.format ? true : undefined} className={classeSelect}>
              <option value="">Choisir…</option>
              {formats.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            {etat.erreurs?.format && <p className="text-base font-semibold text-danger">{etat.erreurs.format}</p>}
          </div>
          <Champ
            label="Places"
            name="capacite"
            type="number"
            min={1}
            max={salle?.capacite}
            required
            defaultValue={v("capacite")}
            erreur={etat.erreurs?.capacite}
            aide={salle ? `${salle.capacite} au maximum` : undefined}
          />
        </div>
        <ChoixThemes themes={themes} coches={Array.isArray(etat.valeurs?.themes) ? etat.valeurs.themes : []} erreur={etat.erreurs?.themes} />
        <ZoneTexte
          label="Description publique"
          name="description"
          rows={6}
          defaultValue={v("description")}
          erreur={etat.erreurs?.description}
          aide="Programme, public visé, intervenants, ce qu'il faut apporter. Elle sera publiée telle quelle."
        />
      </Etape>

      <Etape numero={affiches.stockage ? 4 : 3} titre="Besoins et envoi">
        <ZoneTexte label="Besoins (facultatif, visible par l'IFT seulement)" name="besoins" rows={3} defaultValue={v("besoins")} erreur={etat.erreurs?.besoins} />
        <p className="text-sm text-encre-2">
          L&apos;IFT examine la demande. Une fois la salle validée, l&apos;événement est publié automatiquement sur Agora Tech.
        </p>
        <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
          {enCours ? "Envoi…" : "Envoyer la demande"}
        </BoutonPilule>
      </Etape>
    </form>
  );
}
