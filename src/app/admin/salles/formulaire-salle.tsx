"use client";

import { useActionState } from "react";
import { BoutonPilule, Champ, MessageErreur } from "@/components/ui";
import { enregistrerSalle, type EtatSalle } from "./actions";
import { sansReinitialiser, useViderApresSucces } from "@/components/envoi-formulaire";

type Salle = { id: string; nom: string; capacite: number; equipements: string[]; description: string | null };

export function FormulaireSalle({ salle }: { salle?: Salle }) {
  const [etat, action, enCours] = useActionState(enregistrerSalle, {} as EtatSalle);
  const ajout = useViderApresSucces(salle ? {} : etat);
  return (
    <form ref={ajout} action={action} onSubmit={sansReinitialiser(action)} className="grid gap-3">
      {salle && <input type="hidden" name="id" value={salle.id} />}
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      {etat.ok && !salle && (
        <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          Salle ajoutée.
        </p>
      )}
      {etat.ok && salle && (
        <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
          Modifications enregistrées.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,130px)] [&_input]:min-w-0 [&_input]:w-full">
        <Champ label="Nom" name="nom" required defaultValue={salle?.nom} id={salle ? `nom-${salle.id}` : "nom"} />
        <Champ label="Capacité" name="capacite" type="number" min={1} required defaultValue={salle?.capacite} id={salle ? `cap-${salle.id}` : "capacite"} />
      </div>
      <Champ
        label="Équipements (séparés par des virgules)"
        name="equipements"
        placeholder="Projecteur, Sono, Wifi"
        defaultValue={salle?.equipements.join(", ")}
        id={salle ? `eq-${salle.id}` : "equipements"}
      />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : salle ? "Enregistrer" : "Ajouter la salle"}
      </BoutonPilule>
    </form>
  );
}
