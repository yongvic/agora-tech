"use client";

import { useState } from "react";
import { LIEU_IFT } from "@/lib/lieu";

// Carte chargée seulement au clic : aucun service tiers n'est contacté tant que la personne ne le demande pas.
export function CarteLieu({ requete = LIEU_IFT }: { requete?: string }) {
  const [ouverte, setOuverte] = useState(false);
  const q = encodeURIComponent(requete);
  return (
    <div className="grid gap-2">
      {ouverte ? (
        <iframe
          title={`Carte : ${requete}`}
          src={`https://maps.google.com/maps?q=${q}&z=16&output=embed`}
          className="aspect-[4/3] w-full rounded-xl border-[1.5px] border-trait"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      ) : (
        <button type="button" onClick={() => setOuverte(true)} className="bouton-secondaire min-h-11 justify-self-start rounded-full px-4 text-sm font-bold">
          Afficher la carte
        </button>
      )}
      <p className="text-xs text-encre-2">
        La carte est fournie par Google Maps et ne se charge qu&apos;à ta demande.{" "}
        <a href={`https://www.openstreetmap.org/search?query=${q}`} target="_blank" rel="noopener noreferrer" className="font-bold text-lien">
          Ouvrir dans OpenStreetMap ↗
        </a>
      </p>
    </div>
  );
}
