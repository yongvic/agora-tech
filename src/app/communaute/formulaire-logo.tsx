"use client";

import { startTransition, useActionState, useState } from "react";
import { compresser } from "@/components/choix-affiche";
import { Monogramme } from "@/components/ui";
import { changerLogo, type EtatLogo } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

// Logo carré, réduit à 512 px dans le navigateur avant l'envoi.
export function FormulaireLogo({ communauteId, initiales, logo, actif }: { communauteId: string; initiales: string; logo: string | null; actif: boolean }) {
  const [etat, action, enCours] = useActionState(changerLogo, {} as EtatLogo);
  const [apercu, setApercu] = useState<string | null>(null);
  const [preparation, setPreparation] = useState(false);

  async function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const brut = e.target.files?.[0];
    e.target.value = "";
    if (!brut) return;
    setPreparation(true);
    const petit = await compresser(brut, 512);
    setPreparation(false);
    setApercu((ancien) => {
      if (ancien) URL.revokeObjectURL(ancien);
      return URL.createObjectURL(petit);
    });
    const d = new FormData();
    d.set("communauteId", communauteId);
    d.set("logo", petit);
    startTransition(() => action(d));
  }

  if (!actif) return <p className="text-sm text-encre-2">L&apos;envoi de logo sera disponible quand le stockage de fichiers sera activé.</p>;
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="communauteId" value={communauteId} />
      {/* Après un échec, l'aperçu local n'est plus montré : on revient au logo enregistré. */}
      <Monogramme texte={initiales} logo={(etat.message && !etat.ok ? null : apercu) ?? logo} />
      <label className="bouton-secondaire inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-lien">
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={choisir} disabled={enCours || preparation} />
        {enCours || preparation ? "Envoi…" : logo ? "Changer le logo" : "Ajouter un logo"}
      </label>
      {logo && !enCours && (
        <button type="submit" name="retirer" value="oui" onClick={() => setApercu((ancien) => (ancien && URL.revokeObjectURL(ancien), null))} className="min-h-11 px-2 text-sm font-bold text-danger">
          Retirer
        </button>
      )}
      {etat.message && (
        <p role={etat.ok ? "status" : "alert"} className={`w-full text-sm ${etat.ok ? "text-succes" : "text-danger"}`}>
          {etat.message}
        </p>
      )}
    </form>
  );
}
