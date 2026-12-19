"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

// Brouillon gardé sur l'appareil (refonte UX du 19/12, décision D6) : une saisie longue survit à un onglet
// fermé par le téléphone, à un rechargement, à une session expirée. Enregistré à chaque frappe, repris au
// retour (seulement dans les champs encore vides), effacé après un envoi réussi ou par la personne.
// Jamais les mots de passe, les fichiers ni les champs marqués data-sans-brouillon.

const PREFIXE = "agora-brouillon:";
type Contenu = { le: number; champs: Record<string, string | string[]> };

const ignore = (el: Element) =>
  el instanceof HTMLInputElement && ["password", "file", "hidden", "submit", "button"].includes(el.type);

function lireChamps(form: HTMLFormElement) {
  const champs: Record<string, string | string[]> = {};
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue;
    if (!el.name || ignore(el) || el.closest("[data-sans-brouillon]")) continue;
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (!el.checked) continue;
      const deja = champs[el.name];
      champs[el.name] = el.type === "checkbox" ? [...(Array.isArray(deja) ? deja : []), el.value] : el.value;
      continue;
    }
    if (el.value) champs[el.name] = el.value;
  }
  return champs;
}

// Pose une valeur de façon que React voie le changement (les gestionnaires onChange suivent).
function poser(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, valeur: string) {
  const proto = Object.getPrototypeOf(el) as object;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, valeur);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

// Un champ « non touché » a encore sa valeur d'origine (vide, ou le texte déjà enregistré sur le serveur) :
// seul celui-là reçoit le brouillon, jamais ce que la personne vient de taper.
function intact(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) {
  if (el instanceof HTMLSelectElement) {
    const defaut = Array.from(el.options).find((o) => o.defaultSelected) ?? el.options[0];
    return !defaut || el.value === defaut.value;
  }
  return el.value === el.defaultValue;
}

function restaurer(form: HTMLFormElement, champs: Contenu["champs"]) {
  let n = 0;
  for (const [nom, valeur] of Object.entries(champs)) {
    const liste = Array.from(form.elements).filter(
      (el): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
        (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) && el.name === nom && !ignore(el),
    );
    const cases = liste.filter((el): el is HTMLInputElement => el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio"));
    if (cases.length > 0) {
      // Groupe de cases : repris seulement si personne n'y a touché depuis l'ouverture de la page.
      if (cases.some((el) => el.checked !== el.defaultChecked)) continue;
      for (const el of cases) {
        const voulu = Array.isArray(valeur) ? valeur.includes(el.value) : valeur === el.value;
        if (voulu !== el.checked) {
          el.click();
          n++;
        }
      }
      continue;
    }
    for (const el of liste) {
      if (typeof valeur === "string" && intact(el) && el.value !== valeur) {
        poser(el, valeur);
        n++;
      }
    }
  }
  return n;
}

export function effacerBrouillons() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIXE)) localStorage.removeItem(k);
  } catch {
    // Stockage indisponible : rien à effacer.
  }
}

const heureCourte = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });

// cle : unique par formulaire ET par compte (appareil partagé). retour : l'état renvoyé par l'action serveur
// (useActionState). Un nouvel état sans `ok` = envoi refusé, le brouillon est gardé ; `ok` = enregistré, le
// brouillon est effacé ; une redirection (succès qui change de page) l'efface au démontage.
export function useBrouillon(form: RefObject<HTMLFormElement | null>, cle: string, { retour, actif = true }: { retour?: { ok?: boolean } | object; actif?: boolean } = {}) {
  const complete = PREFIXE + cle;
  const [repris, setRepris] = useState<number | null>(null);
  const envoye = useRef(false);

  // Reprise au montage (après le rendu serveur : le stockage n'existe que sur l'appareil).
  useEffect(() => {
    if (!actif || !form.current) return;
    const f = form.current;
    const t = setTimeout(() => {
      try {
        const brut = localStorage.getItem(complete);
        if (!brut) return;
        const b = JSON.parse(brut) as Contenu;
        // Au-delà de 30 jours, un brouillon n'a plus de sens (dates passées, événement oublié).
        if (Date.now() - b.le > 30 * 86_400_000) return localStorage.removeItem(complete);
        if (restaurer(f, b.champs) > 0) setRepris(b.le);
      } catch {
        // Brouillon illisible : ignoré.
      }
    }, 0);
    return () => clearTimeout(t);
  }, [form, complete, actif]);

  // Enregistrement à chaque saisie.
  useEffect(() => {
    const f = form.current;
    if (!actif || !f) return;
    const enregistrer = () => {
      try {
        const champs = lireChamps(f);
        if (Object.keys(champs).length === 0) localStorage.removeItem(complete);
        else localStorage.setItem(complete, JSON.stringify({ le: Date.now(), champs } satisfies Contenu));
      } catch {
        // Stockage plein ou interdit : le formulaire marche comme avant.
      }
    };
    f.addEventListener("input", enregistrer);
    f.addEventListener("change", enregistrer);
    return () => {
      f.removeEventListener("input", enregistrer);
      f.removeEventListener("change", enregistrer);
    };
  }, [form, complete, actif]);

  // Un envoi suivi d'une erreur garde le brouillon ; un envoi réussi quitte la page (redirection) ou
  // remet le formulaire à zéro : le brouillon est alors effacé au démontage ou au retour sans erreur.
  useEffect(() => {
    envoye.current = false;
    if (retour && "ok" in retour && retour.ok) {
      try {
        localStorage.removeItem(complete);
      } catch {
        // Rien à effacer.
      }
    }
  }, [retour, complete]);
  useEffect(
    () => () => {
      if (envoye.current) {
        try {
          localStorage.removeItem(complete);
        } catch {
          // Rien à effacer.
        }
      }
    },
    [complete],
  );

  const effacer = () => {
    const f = form.current;
    if (f) {
      f.reset();
      // reset() ne prévient pas React : chaque champ annonce sa valeur d'origine (détails de salle, créneaux…).
      for (const el of Array.from(f.elements)) {
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) || ignore(el)) continue;
        el.dispatchEvent(new Event(el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) ? "change" : "input", { bubbles: true }));
      }
    }
    try {
      localStorage.removeItem(complete);
    } catch {
      // Rien à effacer.
    }
    setRepris(null);
  };

  const enregistre = Boolean(retour && "ok" in retour && retour.ok);
  const bandeau =
    repris !== null && !enregistre ? (
      <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ift-doux px-3.5 py-2.5 text-base">
        <span>
          <b>Brouillon repris</b>, enregistré sur cet appareil à {heureCourte.format(repris)}.
        </span>
        <button type="button" onClick={effacer} className="inline-flex min-h-11 items-center rounded-full px-3 font-bold text-lien underline-offset-4 hover:underline">
          Effacer le brouillon
        </button>
      </div>
    ) : null;

  return {
    bandeau,
    // À appeler au moment de l'envoi (avant la réponse du serveur).
    marquerEnvoi: (ev?: { currentTarget: HTMLFormElement }) => {
      // Un fichier encore en cours d'envoi bloque l'envoi (sansReinitialiser) : rien n'est parti.
      if (ev?.currentTarget.querySelector("[data-envoi-en-cours]")) return;
      envoye.current = true;
    },
    // Envoi réussi sans changement de page (formulaire remis à zéro sur place).
    oublier: () => {
      try {
        localStorage.removeItem(complete);
      } catch {
        // Rien à effacer.
      }
      setRepris(null);
    },
  };
}
