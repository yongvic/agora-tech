"use client";

import { startTransition, useActionState } from "react";
import { MessageErreur } from "@/components/ui";
import { traiterLettre, type EtatLettre } from "./actions";

// Brouillon de la lettre : la saisie reste en cas d'erreur, l'envoi demande une confirmation.
export function FormulaireLettre({ id, sujet, contenu, abonnes, ia }: { id: string; sujet: string; contenu: string; abonnes: number; ia: boolean }) {
  const [etat, action, enCours] = useActionState(traiterLettre, {} as EtatLettre);
  const soumettre = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const submitter = (ev.nativeEvent as SubmitEvent).submitter;
    const d = new FormData(ev.currentTarget, submitter);
    startTransition(() => action(d));
  };
  const destinataires = `${abonnes} abonné${abonnes > 1 ? "s" : ""}`;
  return (
    // La clé suit le texte enregistré : après une réécriture par l'IA, les champs montrent la nouvelle version.
    <form key={`${sujet}\u0000${contenu}`} action={action} onSubmit={soumettre} className="mt-3 grid gap-3" aria-busy={enCours}>
      <input type="hidden" name="id" value={id} />
      {etat.message && (etat.ok ? <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">{etat.message}</p> : <MessageErreur>{etat.message}</MessageErreur>)}
      <label className="grid gap-1.5">
        <span className="libelle">Objet</span>
        <input name="sujet" defaultValue={sujet} required minLength={5} maxLength={150} className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3.5" />
      </label>
      <label className="grid gap-1.5">
        <span className="libelle">Texte (une ligne vide sépare les paragraphes)</span>
        <textarea name="contenu" defaultValue={contenu} rows={16} required minLength={20} className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-3 font-mono text-[13px]" />
      </label>
      <div className="flex flex-wrap items-start gap-2">
        <button type="submit" name="intention" value="enregistrer" disabled={enCours} className="min-h-11 rounded-full border-[1.5px] border-trait px-5 text-sm font-bold disabled:opacity-60">
          {enCours ? "Un instant…" : "Enregistrer"}
        </button>
        {ia && (
          <button type="submit" name="intention" value="ia" disabled={enCours} className="bouton-secondaire min-h-11 rounded-full px-5 text-sm font-bold disabled:opacity-60">
            Réécrire l&apos;accroche avec l&apos;IA
          </button>
        )}
        <details className="grid gap-2">
          <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
            Valider et envoyer à {destinataires}
          </summary>
          <p className="mt-2 text-sm text-encre-2">L&apos;envoi est définitif : la lettre part tout de suite à {destinataires}.</p>
          <button type="submit" name="intention" value="envoyer" disabled={enCours} className="mt-2 min-h-11 rounded-full bg-danger px-5 text-sm font-bold text-white disabled:opacity-60">
            {enCours ? "Envoi…" : "Oui, envoyer maintenant"}
          </button>
        </details>
      </div>
    </form>
  );
}
