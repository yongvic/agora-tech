"use client";

import { useActionState, useState } from "react";
import { CarteCommunaute } from "@/components/communautes";
import { BoutonPilule, Champ, ChoixThemes, MessageErreur, ZoneTexte } from "@/components/ui";
import { mettreAJourVitrine, type EtatVitrine } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

type Vitrine = {
  id: string;
  slug: string;
  nom: string;
  logo: string | null;
  couleurAccent: string | null;
  modeAdhesion: string;
  description: string;
  themes: string[];
  siteWeb: string | null;
  reseaux: Record<string, string>;
};

const etatInitial: EtatVitrine = {};

// Formulaire de la page publique, avec à côté l'aperçu en direct de la carte telle que le public la verra
// dans l'annuaire (refonte du 18/12) : il suit chaque frappe, sans rien enregistrer.
export function FormulaireVitrine({ c, themes }: { c: Vitrine; themes: readonly string[] }) {
  const [etat, action, enCours] = useActionState(mettreAJourVitrine, etatInitial);
  const [apercu, setApercu] = useState({ description: c.description, themes: c.themes });
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
    <form
      action={action}
      onSubmit={sansReinitialiser(action)}
      onChange={(e) => {
        const f = new FormData(e.currentTarget);
        setApercu({ description: String(f.get("description") ?? ""), themes: f.getAll("themes").map(String) });
      }}
      className="grid content-start gap-4"
      noValidate
    >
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
    <aside aria-label="Aperçu de la carte publique" className="lg:sticky lg:top-6 lg:self-start">
      <p className="mb-2 flex items-center gap-2 text-sm font-bold text-succes">
        <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
        Aperçu en direct
      </p>
      {/* Aperçu seulement : ni lien ni bouton n'y réagit. */}
      <div inert>
        <CarteCommunaute
          c={{
            slug: c.slug,
            nom: c.nom,
            description: apercu.description.trim() || "Ta présentation apparaîtra ici.",
            themes: apercu.themes,
            logo: c.logo,
            couleurAccent: c.couleurAccent,
            mode: c.modeAdhesion === "validation" ? "validation" : "libre",
          }}
        />
      </div>
      <p className="mt-2 text-xs text-encre-2">C&apos;est la carte de l&apos;annuaire des communautés. Le logo se change au-dessus, il s&apos;affiche après l&apos;envoi.</p>
    </aside>
    </div>
  );
}
