"use client";

import { useState } from "react";

// Boutons de partage d'un événement : WhatsApp, partage du téléphone (ou copie du lien), affiche à télécharger.
export function Partage({ slug, titre }: { slug: string; titre: string }) {
  const [copie, setCopie] = useState(false);
  const url = () => `${window.location.origin}/evenements/${slug}`;
  async function partager() {
    const lien = url();
    if (navigator.share) {
      try {
        await navigator.share({ title: titre, url: lien });
      } catch {
        // Partage annulé : rien à faire.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(lien);
    } catch {
      // Presse-papiers refusé (page non sécurisée, ancien navigateur) : on montre le lien à copier.
      window.prompt("Copie ce lien :", lien);
      return;
    }
    setCopie(true);
    setTimeout(() => setCopie(false), 2500);
  }
  const bouton = "inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait px-4 text-sm font-bold";
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={bouton}
        onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${titre} : ${url()}`)}`, "_blank", "noopener,noreferrer")}
      >
        WhatsApp
      </button>
      <button type="button" onClick={partager} className={bouton}>
        {copie ? "Lien copié" : "Partager"}
      </button>
      <a className={bouton} href={`/evenements/${slug}/affiche`} download>
        Télécharger l&apos;affiche
      </a>
      <a className={bouton} href={`/evenements/${slug}/affiche?format=story`} download>
        Image pour statut WhatsApp
      </a>
    </div>
  );
}
