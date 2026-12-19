"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import type { LectureConvention } from "@/lib/ia/convention";
import { BoutonPilule, Champ, MessageErreur, MessageSucces } from "@/components/ui";
import { creerConvention, envoyerDocumentConvention, joindreDocument, prolongerConvention, type EtatConvention } from "./actions";
import { sansReinitialiser } from "@/components/envoi-formulaire";

const INDICATEURS: [string, string][] = [
  ["", "Pas de mesure automatique"],
  ["nb_evenements", "Événements organisés à l'IFT"],
  ["participants_uniques", "Participants uniques"],
  ["note_moyenne", "Note moyenne des avis"],
];

const classeSelect = "min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3 text-[15px]";

function Liste({ label, name, options, defaut, erreur }: { label: string; name: string; options: [string, string][]; defaut?: string; erreur?: string }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={name} className="libelle">
        {label}
      </label>
      <select id={name} name={name} defaultValue={defaut} className={classeSelect} aria-invalid={erreur ? true : undefined}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {erreur && <p className="text-base font-semibold text-danger">{erreur}</p>}
    </div>
  );
}

export function FormulaireConvention({ communautes }: { communautes: { id: string; nom: string }[] }) {
  const [etat, action, enCours] = useActionState(creerConvention, {} as EtatConvention);
  // Identifiants stables des lignes d'engagement (ajout / retrait sans perdre la saisie des autres).
  const [lignes, setLignes] = useState([0, 1]);
  const [prochain, setProchain] = useState(2);
  const e = etat.erreurs ?? {};
  const formulaire = useRef<HTMLFormElement>(null);
  const [doc, setDoc] = useState<{ url: string; nom: string } | null>(null);
  const [lectureDoc, setLectureDoc] = useState<{ enCours?: boolean; texte?: string; ok?: boolean }>({});
  const [engagementsLus, setEngagementsLus] = useState<LectureConvention["engagements"] | null>(null);

  // Les lignes d'engagement lues dans le PDF sont remplies une fois affichées.
  useEffect(() => {
    const f = formulaire.current;
    if (!engagementsLus || !f) return;
    engagementsLus.forEach((g, k) => {
      const poser = (nom: string, v: string) => {
        const el = f.elements.namedItem(nom) as HTMLInputElement | HTMLSelectElement | null;
        if (el) el.value = v;
      };
      poser(`partie_${k}`, g.partie);
      poser(`description_${k}`, g.description);
      poser(`indicateur_${k}`, g.indicateur ?? "");
      poser(`cible_${k}`, g.cible ? String(g.cible) : "");
    });
    setEngagementsLus(null);
  }, [engagementsLus, lignes]);

  // Champs vides seulement : ce que l'admin a déjà saisi n'est jamais remplacé.
  function remplir(l: LectureConvention): string[] {
    const f = formulaire.current;
    if (!f) return [];
    const faits: string[] = [];
    const poser = (nom: string, v: string | undefined, libelle: string) => {
      const el = f.elements.namedItem(nom) as HTMLInputElement | HTMLSelectElement | null;
      if (!v || !el || el.value) return;
      el.value = v;
      faits.push(libelle);
    };
    if (l.communaute) {
      const cle = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const trouvee = communautes.find((c) => cle(c.nom) && (cle(l.communaute!).includes(cle(c.nom)) || cle(c.nom).includes(cle(l.communaute!))));
      poser("communauteId", trouvee?.id, "communauté");
    }
    poser("objet", l.objet, "objet");
    poser("dateSignature", l.dateSignature, "signature");
    poser("dateEffet", l.dateEffet, "date d'effet");
    poser("dateEcheance", l.dateEcheance, "échéance");
    const descriptions = [...f.querySelectorAll<HTMLInputElement>('input[name^="description_"]')];
    if (l.engagements.length && descriptions.every((d) => !d.value)) {
      const n = Math.min(20, l.engagements.length);
      setLignes(Array.from({ length: n }, (_, i) => i));
      setProchain(n);
      setEngagementsLus(l.engagements.slice(0, n));
      faits.push(`${n} engagement${n > 1 ? "s" : ""}`);
    }
    return faits;
  }

  async function choisirPdf(fichier: File | undefined) {
    if (!fichier) return;
    setLectureDoc({ enCours: true });
    const d = new FormData();
    d.set("document", fichier);
    try {
      const r = await envoyerDocumentConvention(d);
      if (!r.ok) return setLectureDoc({ texte: r.message });
      setDoc({ url: r.url, nom: r.nom });
      const faits = r.lecture ? remplir(r.lecture) : [];
      setLectureDoc({ ok: true, texte: faits.length ? `${r.message} Rempli : ${faits.join(", ")}.` : r.message });
    } catch {
      setLectureDoc({ texte: "Envoi impossible pour le moment. Réessaie dans un instant." });
    }
  }

  return (
    // Envoi sans réinitialiser le formulaire : en cas d'erreur, la saisie reste en place.
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        const donnees = new FormData(ev.currentTarget);
        startTransition(() => action(donnees));
      }}
      ref={formulaire}
      className="mt-6 grid gap-6"
      noValidate
    >
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <div className="grid gap-3 rounded-carte bg-surface p-5 shadow-carte">
        <p className="font-semibold">Convention signée (PDF, facultatif)</p>
        <p className="text-sm text-encre-2">Joins le PDF : il reste privé (admin IFT seulement) et l&apos;IA en tire la fiche et les engagements, que tu vérifies.</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className="bouton-secondaire min-h-12 cursor-pointer rounded-full px-5 font-semibold">
            <input type="file" accept="application/pdf" className="sr-only" disabled={lectureDoc.enCours} onChange={(ev) => choisirPdf(ev.target.files?.[0])} />
            {lectureDoc.enCours ? "Lecture du document…" : doc ? "Remplacer le PDF" : "Choisir le PDF"}
          </label>
          {doc && <span className="font-mono text-xs">{doc.nom}</span>}
        </div>
        {lectureDoc.texte && (
          <p role="status" className={`text-sm ${lectureDoc.ok ? "font-semibold" : "text-danger"}`}>{lectureDoc.texte}</p>
        )}
        {doc && (
          <>
            <input type="hidden" name="document" value={doc.url} />
            <input type="hidden" name="documentNom" value={doc.nom} />
          </>
        )}
      </div>
      <div className="grid gap-4 rounded-carte bg-surface p-5 shadow-carte md:grid-cols-2">
        <Liste label="Communauté" name="communauteId" options={[["", "Choisir…"], ...communautes.map((c) => [c.id, c.nom] as [string, string])]} erreur={e.communauteId} />
        <Liste label="Statut" name="statut" options={[["active", "Active (signée)"], ["brouillon", "Brouillon (en discussion)"]]} />
        <div className="md:col-span-2">
          <Champ label="Objet" name="objet" placeholder="Accueil des rencontres mensuelles et du hackathon annuel" erreur={e.objet} />
        </div>
        <Champ label="Signée le" name="dateSignature" type="date" erreur={e.dateSignature} aide="Facultatif" />
        <Champ label="Prend effet le" name="dateEffet" type="date" erreur={e.dateEffet} />
        <Champ label="Échéance" name="dateEcheance" type="date" erreur={e.dateEcheance} aide="Alerte 60 jours avant." />
        <div className="grid gap-1.5 md:col-span-2">
          <label htmlFor="notes" className="libelle">
            Notes internes
          </label>
          <textarea id="notes" name="notes" rows={3} className="rounded-xl border-[1.5px] border-trait bg-surface px-3.5 py-2.5 text-[15px]" />
        </div>
      </div>

      <section>
        <h2 className="titre text-xl">Engagements</h2>
        <p className="mt-1 text-sm text-encre-2">Ce que chaque partie promet. Avec un indicateur, la plateforme mesure seule si la cible est atteinte.</p>
        <ul className="mt-4 grid gap-3">
          {lignes.map((id, k) => (
            <li key={id} className="grid gap-3 rounded-carte bg-surface p-4 shadow-carte md:grid-cols-[10rem_1fr_14rem_7rem_auto] md:items-start">
              <Liste label="Partie" name={`partie_${k}`} options={[["communaute", "La communauté"], ["ift", "L'IFT"]]} />
              <Champ label="Engagement" name={`description_${k}`} placeholder="Organiser au moins 4 rencontres par an" erreur={e[`engagement_${k}_description`]} />
              <Liste label="Indicateur" name={`indicateur_${k}`} options={INDICATEURS} />
              <Champ label="Cible" name={`cible_${k}`} inputMode="decimal" placeholder="4" erreur={e[`engagement_${k}_cible`]} />
              <button
                type="button"
                onClick={() => setLignes((l) => l.filter((x) => x !== id))}
                className="min-h-11 self-end rounded-full px-3 text-sm font-semibold text-encre-2 md:mb-1"
                aria-label={`Retirer l'engagement ${k + 1}`}
              >
                Retirer
              </button>
            </li>
          ))}
        </ul>
        {lignes.length < 20 && (
          <button
            type="button"
            onClick={() => {
              setLignes((l) => [...l, prochain]);
              setProchain((p) => p + 1);
            }}
            className="mt-3 min-h-11 rounded-full border-[1.5px] border-trait px-4 text-sm font-bold"
          >
            + Ajouter un engagement
          </button>
        )}
      </section>

      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer la convention"}
      </BoutonPilule>
    </form>
  );
}

export function FormulaireProlonger({ numero, minimum }: { numero: number; minimum: string }) {
  const [etat, action, enCours] = useActionState(prolongerConvention, {} as EtatConvention);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-3">
      <input type="hidden" name="numero" value={numero} />
      <Champ label="Nouvelle échéance" name="dateEcheance" type="date" min={minimum} erreur={etat.erreurs?.dateEcheance} />
      {etat.message && (etat.ok ? <MessageSucces>{etat.message}</MessageSucces> : <MessageErreur>{etat.message}</MessageErreur>)}
      <BoutonPilule type="submit" disabled={enCours}>
        {enCours ? "Renouvellement…" : "Renouveler"}
      </BoutonPilule>
    </form>
  );
}

export function FormulaireDocument({ numero, aDocument }: { numero: number; aDocument: boolean }) {
  const [etat, action, enCours] = useActionState(joindreDocument, {} as EtatConvention);
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-2">
      <input type="hidden" name="numero" value={numero} />
      {etat.message && <MessageErreur>{etat.message}</MessageErreur>}
      <label htmlFor="document-convention" className="libelle">{aDocument ? "Remplacer le PDF signé" : "Joindre le PDF signé"}</label>
      <input id="document-convention" type="file" name="document" accept="application/pdf" required className="text-sm" />
      <button type="submit" disabled={enCours} className="bouton-secondaire min-h-11 rounded-full px-4 text-sm font-bold">
        {enCours ? "Envoi…" : "Envoyer"}
      </button>
    </form>
  );
}
