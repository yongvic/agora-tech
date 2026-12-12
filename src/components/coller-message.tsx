"use client";

import { useState } from "react";
import type { ChampsAffiche } from "@/lib/ia/champs-affiche";
import type { ResultatMessage } from "@/app/communaute/demandes/actions";

// « Tu as déjà annoncé l'événement sur WhatsApp ? » : on colle le message, l'IA remplit la fiche.
export function CollerMessage({ lire, onChamps }: { lire: (d: FormData) => Promise<ResultatMessage>; onChamps: (c: ChampsAffiche) => string[] }) {
  const [texte, setTexte] = useState("");
  const [etat, setEtat] = useState<{ enCours?: boolean; message?: string; ok?: boolean }>({});
  async function lancer() {
    setEtat({ enCours: true });
    const d = new FormData();
    d.set("message", texte);
    try {
      const r = await lire(d);
      if (!r.ok) return setEtat({ message: r.message });
      const remplis = onChamps(r.champs);
      setEtat({
        ok: true,
        message: remplis.length ? `${r.message} Rempli : ${remplis.join(", ")}.` : "Les champs étaient déjà remplis : rien n'a été remplacé.",
      });
    } catch {
      setEtat({ message: "Lecture impossible pour le moment. Remplis la fiche à la main." });
    }
  }
  return (
    <details className="rounded-carte bg-surface p-5 shadow-carte">
      <summary className="cursor-pointer font-semibold">Déjà annoncé sur WhatsApp ? Colle le message, l&apos;IA remplit la fiche</summary>
      <div className="mt-3 grid gap-3">
        <label htmlFor="message-ia" className="libelle">Message d&apos;annonce</label>
        <textarea
          id="message-ia"
          rows={6}
          maxLength={6000}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          placeholder="Colle ici le message envoyé dans ton groupe WhatsApp ou par email."
          className="rounded-xl border-[1.5px] border-trait bg-surface p-3 text-[15px]"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={lancer} disabled={etat.enCours || texte.trim().length < 20} className="bouton-secondaire min-h-11 rounded-full px-5 font-semibold disabled:opacity-50">
            {etat.enCours ? "Lecture en cours…" : "Remplir la fiche"}
          </button>
          <p role="status" aria-live="polite" className={`text-sm ${etat.ok ? "text-succes" : "text-encre-2"}`}>{etat.message}</p>
        </div>
        <p className="text-xs text-encre-2">Rien n&apos;est envoyé : tu vérifies et corriges chaque champ avant d&apos;envoyer la demande.</p>
      </div>
    </details>
  );
}
