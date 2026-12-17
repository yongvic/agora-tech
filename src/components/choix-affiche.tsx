"use client";

import { useRef, useState } from "react";
import type { ChampsAffiche } from "@/lib/ia/champs-affiche";
import type { ResultatAffiche } from "@/app/communaute/demandes/actions";

// Côté plus long d'une affiche après compression : nette sur un téléphone comme en partage WhatsApp,
// légère à envoyer (en général 150 à 500 Ko au lieu de plusieurs Mo).
const COTE_MAX = 1600;

// Réduit et recompresse l'image sur l'appareil avant l'envoi : moins de données mobiles, envoi plus rapide.
export async function compresser(fichier: File, coteMax = COTE_MAX): Promise<File> {
  try {
    const image = await createImageBitmap(fichier);
    const echelle = Math.min(1, coteMax / Math.max(image.width, image.height));
    const toile = document.createElement("canvas");
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    toile.getContext("2d")?.drawImage(image, 0, 0, toile.width, toile.height);
    image.close();
    // JPEG : lisible partout, y compris par le générateur d'aperçus de liens (WhatsApp, LinkedIn).
    const final = await new Promise<Blob | null>((ok) => toile.toBlob(ok, "image/jpeg", 0.85));
    if (!final || (final.size >= fichier.size && fichier.type === "image/jpeg")) return fichier;
    return new File([final], "affiche.jpg", { type: "image/jpeg" });
  } catch {
    return fichier;
  }
}

type Etat = { etape: "vide" } | { etape: "envoi"; apercu: string } | { etape: "ok"; url: string; message: string } | { etape: "erreur"; message: string };

export function ChoixAffiche({
  urlInitiale,
  envoyer,
  onChamps,
  iaActive,
}: {
  urlInitiale?: string;
  envoyer: (donnees: FormData) => Promise<ResultatAffiche>;
  onChamps?: (champs: ChampsAffiche) => string[];
  iaActive: boolean;
}) {
  const [etat, setEtat] = useState<Etat>(urlInitiale ? { etape: "ok", url: urlInitiale, message: "Affiche ajoutée." } : { etape: "vide" });
  const champ = useRef<HTMLInputElement>(null);

  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(fichier.type)) {
      setEtat({ etape: "erreur", message: "Format non accepté : choisis une image JPG, PNG ou WebP." });
      return;
    }
    const apercu = URL.createObjectURL(fichier);
    setEtat({ etape: "envoi", apercu });
    try {
      const donnees = new FormData();
      donnees.set("affiche", await compresser(fichier));
      const r = await envoyer(donnees);
      if (!r.ok) {
        setEtat({ etape: "erreur", message: r.message });
        return;
      }
      const remplis = r.champs && onChamps ? onChamps(r.champs) : [];
      const message = remplis.length > 0 ? `${r.message} Rempli : ${remplis.join(", ")}.` : r.message;
      setEtat({ etape: "ok", url: r.url, message });
    } catch {
      setEtat({ etape: "erreur", message: "L'envoi n'a pas abouti. Vérifie ta connexion et réessaie." });
    } finally {
      URL.revokeObjectURL(apercu);
      if (champ.current) champ.current.value = "";
    }
  }

  const url = etat.etape === "ok" ? etat.url : "";
  return (
    // Tant que l'affiche part, le formulaire parent refuse l'envoi (voir sansReinitialiser).
    <div className="grid gap-3" data-envoi-en-cours={etat.etape === "envoi" || undefined}>
      <input type="hidden" name="affiche" value={url} />
      <input
        ref={champ}
        id="fichier-affiche"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => choisir(e.target.files?.[0])}
        disabled={etat.etape === "envoi"}
      />
      {etat.etape === "ok" || etat.etape === "envoi" ? (
        <div className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- image déjà compressée, servie telle quelle */}
          <img
            src={etat.etape === "ok" ? etat.url : etat.apercu}
            alt="Aperçu de l'affiche"
            className={`aspect-[4/5] w-full rounded-xl border border-trait object-cover ${etat.etape === "envoi" ? "animate-pulse opacity-70" : ""}`}
          />
          <div className="grid gap-2">
            <p role="status" tabIndex={-1} className="text-sm font-semibold">
              {etat.etape === "envoi" ? `${iaActive ? "Envoi et lecture de l'affiche…" : "Envoi de l'affiche…"} Attends la fin avant de valider.` : etat.message}
            </p>
            {etat.etape === "ok" && (
              <div className="flex flex-wrap gap-2">
                <label htmlFor="fichier-affiche" className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-bold">
                  Changer d&apos;affiche
                </label>
                <button type="button" onClick={() => setEtat({ etape: "vide" })} className="min-h-11 rounded-full px-4 text-sm font-bold text-encre-2 hover:text-encre">
                  Retirer
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <label
          htmlFor="fichier-affiche"
          className="bouton-anime grid min-h-32 cursor-pointer place-items-center gap-1 rounded-2xl border-2 border-dashed border-laterite/50 bg-laterite/5 p-5 text-center hover:border-laterite"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="h-8 w-8 text-lien" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <circle cx="9" cy="9" r="2" />
            <path d="m21 15-5-5L5 21" />
          </svg>
          <span className="font-bold">Ajouter l&apos;affiche</span>
          <span className="text-sm text-encre-2">
            {iaActive ? "Photo ou fichier : on lit l'affiche et on remplit la fiche pour toi." : "Photo ou fichier JPG, PNG ou WebP."}
          </span>
        </label>
      )}
      {etat.etape === "erreur" && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {etat.message}
        </p>
      )}
    </div>
  );
}
