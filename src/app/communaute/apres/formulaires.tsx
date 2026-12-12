"use client";

import { useActionState, useState } from "react";
import { compresser } from "@/components/choix-affiche";
import { BoutonPilule, Champ, MessageErreur, ZoneTexte } from "@/components/ui";
import { ajouterMedia, analyserEmargement, confirmerEmargement, enregistrerBilan, enregistrerCompteRendu, type EtatApres, type ResultatEmargement } from "./actions";

function Retour({ etat, ok }: { etat: EtatApres; ok: string }) {
  if (etat.ok)
    return (
      <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
        {etat.message ?? ok}
      </p>
    );
  if (etat.message) return <MessageErreur>{etat.message}</MessageErreur>;
  return null;
}

export function FormulaireBilan({ evenementId, valeurs }: { evenementId: string; valeurs: { pointsForts?: string | null; difficultes?: string | null; besoins?: string | null } }) {
  const [etat, action, enCours] = useActionState(enregistrerBilan, {} as EtatApres);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="evenementId" value={evenementId} />
      <Retour etat={etat} ok="Bilan enregistré." />
      <ZoneTexte label="Ce qui a bien marché" name="pointsForts" rows={3} defaultValue={valeurs.pointsForts ?? ""} />
      <ZoneTexte label="Difficultés rencontrées" name="difficultes" rows={3} defaultValue={valeurs.difficultes ?? ""} />
      <ZoneTexte label="Besoins pour la prochaine fois (matériel, salle, IFT…)" name="besoins" rows={3} defaultValue={valeurs.besoins ?? ""} />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer le bilan"}
      </BoutonPilule>
    </form>
  );
}

export function FormulaireCompteRendu({ evenementId, contenu, publie }: { evenementId: string; contenu: string; publie: boolean }) {
  const [etat, action, enCours] = useActionState(enregistrerCompteRendu, {} as EtatApres);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="evenementId" value={evenementId} />
      <Retour etat={etat} ok="Compte rendu enregistré." />
      <ZoneTexte
        label="Compte rendu"
        name="contenu"
        rows={10}
        defaultValue={contenu}
        aide="Ce qui a été présenté, les échanges, les ressources partagées, la suite prévue. L'aide à la rédaction par l'IA arrivera avec Gemini."
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="publier" value="non" disabled={enCours} className="min-h-11 rounded-full border-[1.5px] border-trait px-5 text-sm font-bold">
          Enregistrer le brouillon
        </button>
        <BoutonPilule type="submit" name="publier" value="oui" disabled={enCours}>
          {publie ? "Mettre à jour la version publiée" : "Publier sur la page de l'événement"}
        </BoutonPilule>
      </div>
    </form>
  );
}

export function FormulaireMedia({ evenementId, types }: { evenementId: string; types: Record<string, string> }) {
  const [etat, action, enCours] = useActionState(ajouterMedia, {} as EtatApres);
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="evenementId" value={evenementId} />
      <Retour etat={etat} ok="Lien ajouté." />
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <div className="grid gap-1.5">
          <label htmlFor="type-media" className="libelle">Type</label>
          <select id="type-media" name="type" className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3">
            {Object.entries(types).map(([cle, libelle]) => (
              <option key={cle} value={cle}>{libelle}</option>
            ))}
          </select>
        </div>
        <Champ label="Titre" name="titre" id="titre-media" placeholder="Photos de l'atelier" />
      </div>
      <Champ label="Lien (Google Photos, Drive, YouTube, GitHub…)" name="url" id="url-media" type="url" placeholder="https://" />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Ajout…" : "Ajouter le lien"}
      </BoutonPilule>
    </form>
  );
}

// Photo de la feuille d'émargement papier : l'IA lit les noms, le responsable confirme qui était là.
export function FormulaireEmargement({ evenementId }: { evenementId: string }) {
  const [lecture, setLecture] = useState<{ enCours?: boolean; resultat?: ResultatEmargement }>({});
  const [etat, action, enCours] = useActionState(confirmerEmargement, {} as EtatApres);
  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setLecture({ enCours: true });
    const d = new FormData();
    d.set("evenementId", evenementId);
    d.set("photo", await compresser(fichier, 2200));
    try {
      setLecture({ resultat: await analyserEmargement(d) });
    } catch {
      setLecture({ resultat: { ok: false, message: "Lecture impossible pour le moment. Réessaie dans un instant." } });
    }
  }
  const r = lecture.resultat;
  const retrouves = r?.ok ? r.lignes.filter((l) => l.userId) : [];
  const inconnus = r?.ok ? r.lignes.filter((l) => !l.userId) : [];
  return (
    <div className="grid gap-3">
      <label className="bouton-secondaire min-h-12 cursor-pointer justify-self-start rounded-full px-5 font-semibold">
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(e) => choisir(e.target.files?.[0])} disabled={lecture.enCours} />
        {lecture.enCours ? "Lecture de la feuille…" : "Photographier la feuille"}
      </label>
      {r && !r.ok && <MessageErreur>{r.message}</MessageErreur>}
      {r?.ok && (
        <form action={action} className="grid gap-3">
          <input type="hidden" name="evenementId" value={evenementId} />
          <Retour etat={etat} ok="Présences ajoutées." />
          <p className="text-sm text-encre-2">
            {r.lignes.length} ligne{r.lignes.length > 1 ? "s" : ""} lue{r.lignes.length > 1 ? "s" : ""}, {retrouves.length} inscrit{retrouves.length > 1 ? "s" : ""} retrouvé{retrouves.length > 1 ? "s" : ""}. Décoche toute personne qui n&apos;était pas là.
          </p>
          {retrouves.length > 0 && (
            <ul className="grid gap-2">
              {retrouves.map((l) => (
                <li key={l.userId}>
                  <label className="flex min-h-11 items-center gap-3 rounded-xl border-[1.5px] border-trait p-3">
                    <input type="checkbox" name="userId" value={l.userId!} defaultChecked={l.certitude === "forte" || l.certitude === "nom"} className="h-5 w-5 accent-laterite" />
                    <span className="min-w-0">
                      <b className="block">{l.compte}</b>
                      <span className="text-xs text-encre-2">Écrit : « {l.nom} »{l.certitude === "forte" ? " · email ou téléphone identique" : " · même nom"}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {inconnus.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">{inconnus.length} nom{inconnus.length > 1 ? "s" : ""} non retrouvé{inconnus.length > 1 ? "s" : ""} parmi les inscrits</summary>
              <p className="mt-2 text-encre-2">{inconnus.map((l) => l.nom).join(", ")}</p>
              <p className="mt-1 text-xs text-encre-2">Sans inscription, une présence ne peut pas être comptée : ces personnes peuvent créer leur passeport pour la prochaine fois.</p>
            </details>
          )}
          {retrouves.length > 0 && (
            <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
              {enCours ? "Enregistrement…" : "Confirmer les présences"}
            </BoutonPilule>
          )}
        </form>
      )}
      <p className="text-xs text-encre-2">La photo sert seulement à la lecture : elle n&apos;est pas conservée.</p>
    </div>
  );
}
