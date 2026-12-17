"use client";

import { useActionState, useRef, useState } from "react";
import { enregistrerTraduction, proposerTraduction, type CibleTraduction, type EtatTraduction } from "@/app/communaute/traduction-actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

// Bloc « Version anglaise » : l'IA propose, la personne relit, corrige et enregistre (ou laisse vide).
export function Traduction({ cible, id, titreEn, texteEn, avecTitre = false, ia }: { cible: CibleTraduction; id: string; titreEn?: string | null; texteEn?: string | null; avecTitre?: boolean; ia: boolean }) {
  const [etat, action, enCours] = useActionState(enregistrerTraduction, {} as EtatTraduction);
  const [proposition, setProposition] = useState<{ enCours?: boolean; message?: string }>({});
  const formulaire = useRef<HTMLFormElement>(null);

  async function proposer() {
    setProposition({ enCours: true });
    const d = new FormData();
    d.set("cible", cible);
    d.set("id", id);
    try {
      const r = await proposerTraduction(d);
      if (!r.ok) return setProposition({ message: r.message });
      const f = formulaire.current;
      const zone = f?.elements.namedItem("texteEn") as HTMLTextAreaElement | null;
      const titre = f?.elements.namedItem("titreEn") as HTMLInputElement | null;
      if (zone) zone.value = r.texte;
      if (titre && r.titre) titre.value = r.titre;
      setProposition({ message: "Traduction proposée : relis-la, puis enregistre." });
    } catch {
      setProposition({ message: "Traduction impossible pour le moment." });
    }
  }

  return (
    <details className="rounded-xl border-[1.5px] border-trait p-4" open={Boolean(texteEn) || undefined}>
      <summary className="cursor-pointer font-semibold">
        Version anglaise {texteEn ? <span className="etiquette">publiée</span> : <span className="etiquette">facultative</span>}
      </summary>
      <form ref={formulaire} action={action} onSubmit={sansReinitialiser(action)} className="mt-3 grid gap-3" lang="en">
        <input type="hidden" name="cible" value={cible} />
        <input type="hidden" name="id" value={id} />
        {avecTitre && (
          <label className="grid gap-1.5">
            <span className="libelle">Titre en anglais</span>
            <input name="titreEn" defaultValue={titreEn ?? ""} maxLength={120} className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3.5" />
          </label>
        )}
        <label className="grid gap-1.5">
          <span className="libelle">Texte en anglais</span>
          <textarea name="texteEn" defaultValue={texteEn ?? ""} rows={6} maxLength={10000} className="rounded-xl border-[1.5px] border-trait bg-surface p-3 text-[15px]" />
        </label>
        <div className="flex flex-wrap items-center gap-2" lang="fr">
          {ia && (
            <button type="button" onClick={proposer} disabled={proposition.enCours} className="bouton-secondaire min-h-11 rounded-full px-4 text-sm font-bold disabled:opacity-50">
              {proposition.enCours ? "Traduction…" : "Proposer une traduction (IA)"}
            </button>
          )}
          <button type="submit" disabled={enCours} className="min-h-11 rounded-full bg-bloc px-5 text-sm font-bold text-sur-bloc">
            {enCours ? "Enregistrement…" : "Enregistrer la version anglaise"}
          </button>
        </div>
        <p role="status" aria-live="polite" className="text-sm text-encre-2" lang="fr">{etat.message ?? proposition.message}</p>
        <p className="text-xs text-encre-2" lang="fr">Visible sur la page publique avec un bouton « Read in English ». Laisse vide pour la retirer.</p>
      </form>
    </details>
  );
}
