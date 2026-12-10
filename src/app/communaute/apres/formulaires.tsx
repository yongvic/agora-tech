"use client";

import { useActionState } from "react";
import { BoutonPilule, Champ, MessageErreur, ZoneTexte } from "@/components/ui";
import { ajouterMedia, enregistrerBilan, enregistrerCompteRendu, type EtatApres } from "./actions";

function Retour({ etat, ok }: { etat: EtatApres; ok: string }) {
  if (etat.message) return <MessageErreur>{etat.message}</MessageErreur>;
  if (etat.ok)
    return (
      <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
        {ok}
      </p>
    );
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
          <label htmlFor="type-media" className="etiquette">Type</label>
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
