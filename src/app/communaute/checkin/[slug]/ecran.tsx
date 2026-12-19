"use client";

import jsQR from "jsqr";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type Participant = { h: string; n: string; s: "inscrit" | "en_attente" | "present" };
type Liste = { participants: Participant[]; presents: number; confirmes: number; expressRestants?: number };
type Element =
  | { cle: string; type: "qr"; jeton: string; le: number }
  | { cle: string; type: "manuel"; h: string; le: number }
  | { cle: string; type: "express"; nom: string; email: string; telephone: string; le: number };
type Ton = "ok" | "alerte" | "erreur";
type Retour = { ton: Ton; titre: string; detail?: string; le: number };
// État du téléchargement de la liste des inscrits.
type EtatListe = "attente" | "lente" | "ok" | "serveur" | "session" | "ferme";

const PREFIXE = "AGORA:";
// Au-delà, le dernier résultat s'estompe : il ne peut plus passer pour celui de la personne suivante.
const DUREE_RETOUR_MS = 8000;

async function sha256(texte: string) {
  const octets = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte));
  return [...new Uint8Array(octets)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function lire<T>(cle: string, defaut: T): T {
  try {
    const v = localStorage.getItem(cle);
    return v ? (JSON.parse(v) as T) : defaut;
  } catch {
    return defaut;
  }
}

function appareilId() {
  let id = localStorage.getItem("agora-appareil");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("agora-appareil", id);
  }
  return id;
}

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

// Pictogramme de l'état d'un résultat : la couleur n'est jamais seule (forme + mot + couleur).
const PICTO: Record<Ton, string> = {
  ok: "M5 12.5 10 17.5 19 7",
  alerte: "M12 7v6M12 17h.01",
  erreur: "M7 7l10 10M17 7 7 17",
};
const MOT: Record<Ton, string> = { ok: "Entrée validée", alerte: "À vérifier", erreur: "Refusé" };
const FOND: Record<Ton, string> = { ok: "bg-[#0e3b24] ring-[#22c55e]", alerte: "bg-[#3d2c06] ring-[#f5b301]", erreur: "bg-[#401416] ring-[#ff6b6b]" };
const PASTILLE: Record<Ton, string> = { ok: "bg-[#22c55e] text-[#08210f]", alerte: "bg-[#f5b301] text-[#2a1d00]", erreur: "bg-[#ff6b6b] text-[#2a0606]" };

// R-05 Mode check-in, écran étalon de la refonte UX du 19/12 (docs/refonte-ux/04-decisions.md, D2).
// Tout est d'abord enregistré sur le téléphone, puis envoyé dès que le réseau le permet (logique inchangée).
// Ordre de l'écran, du haut vers le bas : où suis-je et combien sont entrés ; chercher par nom (toujours ouvert) ;
// caméra ; dernier résultat (place réservée : rien ne saute) ; passeport express ; envoi ; fin du check-in, à part.
// Fenêtre où le serveur accepte une présence (src/lib/checkin.ts, dansFenetre) : 3 h avant le début, 3 h après la fin.
// Le check-in ouvre 24 h avant pour télécharger la liste ; avant la fenêtre, l'écran refuse la coche au lieu de
// l'envoyer pour rien (le serveur la rejetterait, et la personne serait comptée puis décomptée).
const MARGE_MS = 3 * 3600_000;
const heureLome = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lome" });

export function EcranCheckin({ evenementId, titre, horaire, debut, fin: finEvenement }: { evenementId: string; titre: string; horaire?: string; debut?: string; fin?: string }) {
  const router = useRouter();
  const chemin = usePathname();
  const cleListe = `agora-checkin-liste-${evenementId}`;
  const cleFile = `agora-checkin-file-${evenementId}`;
  const [liste, setListe] = useState<Liste | null>(null);
  const [etatListe, setEtatListe] = useState<EtatListe>("attente");
  const [file, setFile] = useState<Element[]>([]);
  const [enLigne, setEnLigne] = useState(true);
  const [retour, setRetour] = useState<Retour | null>(null);
  const [maintenant, setMaintenant] = useState(0);
  const [recherche, setRecherche] = useState("");
  const [camera, setCamera] = useState(false);
  const [relance, setRelance] = useState(0);
  const [erreurCamera, setErreurCamera] = useState<string | null>(null);
  const [fin, setFin] = useState(false);
  // Heure lue après le premier rendu (le serveur et le téléphone n'ont pas la même horloge).
  const [maintenantPage, setMaintenantPage] = useState(0);
  useEffect(() => {
    const maj = () => setMaintenantPage(Date.now());
    const t = setTimeout(maj, 0);
    const i = setInterval(maj, 60_000);
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, []);
  const video = useRef<HTMLVideoElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const champRecherche = useRef<HTMLInputElement>(null);
  const dernierScan = useRef<{ data: string; t: number } | null>(null);
  const envoiEnCours = useRef(false);
  // La liste est lue via une référence dans le traitement du scan : sinon la caméra redémarrerait à chaque scan.
  const listeRef = useRef<Liste | null>(null);
  useEffect(() => {
    listeRef.current = liste;
  }, [liste]);

  const signaler = useCallback((r: Omit<Retour, "le">) => {
    setRetour({ ...r, le: Date.now() });
    setMaintenant(Date.now());
  }, []);

  const ouverture = debut ? new Date(debut).getTime() - MARGE_MS : null;
  const fermeture = finEvenement ? new Date(finEvenement).getTime() + MARGE_MS : null;
  const horsFenetre = useCallback(() => {
    const t = Date.now();
    if (ouverture !== null && t < ouverture) {
      navigator.vibrate?.([80, 60, 80]);
      signaler({ ton: "erreur", titre: "Trop tôt pour valider une entrée", detail: `Les entrées comptent à partir de ${heureLome.format(ouverture).replace(":", " h ")}. Rien n'a été enregistré.` });
      return true;
    }
    if (fermeture !== null && t > fermeture) {
      signaler({ ton: "erreur", titre: "Événement terminé depuis plus de 3 h", detail: "Les entrées ne sont plus acceptées. Préviens l'IFT en cas d'oubli." });
      return true;
    }
    return false;
  }, [ouverture, fermeture, signaler]);

  // Horloge du résultat : « il y a 3 s », puis estompé au-delà de 8 s.
  useEffect(() => {
    if (!retour) return;
    const t = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => clearInterval(t);
  }, [retour]);

  // Liste et file gardées sur le téléphone : la page continue de fonctionner sans réseau.
  useEffect(() => {
    const t = setTimeout(() => {
      const gardee = lire<Liste | null>(cleListe, null);
      setListe(gardee);
      setFile(lire<Element[]>(cleFile, []));
      setEnLigne(navigator.onLine);
    }, 0);
    return () => clearTimeout(t);
  }, [cleListe, cleFile]);
  useEffect(() => {
    if (liste) localStorage.setItem(cleListe, JSON.stringify(liste));
  }, [liste, cleListe]);
  useEffect(() => {
    localStorage.setItem(cleFile, JSON.stringify(file));
  }, [file, cleFile]);

  const charger = useCallback(async () => {
    // Réseau lent : au bout de 3 s, on le dit, et on dit ce qui marche déjà.
    const lente = setTimeout(() => setEtatListe((e) => (e === "attente" ? "lente" : e)), 3000);
    try {
      const r = await fetch(`/api/checkin/${evenementId}`, { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        setListe({ participants: d.participants, presents: d.presents, confirmes: d.confirmes, expressRestants: d.expressRestants });
        setEtatListe("ok");
        setEnLigne(true);
      } else if (r.status === 401) {
        setEtatListe("session");
      } else if (r.status === 403) {
        setEtatListe("ferme");
        // Check-in fermé et plus rien à envoyer : la liste des inscrits n'a plus à rester sur le téléphone.
        if (lire<Element[]>(cleFile, []).length === 0) {
          localStorage.removeItem(cleListe);
          setListe(null);
        }
      } else {
        setEtatListe("serveur");
      }
    } catch {
      setEnLigne(false);
      setEtatListe((e) => (e === "ok" ? e : "serveur"));
    } finally {
      clearTimeout(lente);
    }
  }, [evenementId, cleFile, cleListe]);

  const synchroniser = useCallback(async () => {
    const aEnvoyer = lire<Element[]>(cleFile, []);
    if (envoiEnCours.current || aEnvoyer.length === 0 || !navigator.onLine) return;
    envoiEnCours.current = true;
    try {
      const r = await fetch(`/api/checkin/${evenementId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appareilId: appareilId(), elements: aEnvoyer }),
      });
      if (r.status === 401) {
        setEtatListe("session");
        return;
      }
      if (r.status === 403) {
        signaler({ ton: "erreur", titre: "Envoi refusé par le serveur", detail: "L'envoi ferme 72 h après l'événement. Préviens l'IFT avant d'effacer quoi que ce soit." });
        return;
      }
      if (!r.ok) return;
      const d = await r.json();
      const traites = new Set<string>(d.resultats.map((x: { cle: string }) => x.cle));
      setFile((f) => f.filter((e) => !traites.has(e.cle)));
      setListe({ participants: d.participants, presents: d.presents, confirmes: d.confirmes, expressRestants: d.expressRestants });
      setEnLigne(true);
      const compte = (etat: string) => d.resultats.filter((x: { etat: string }) => x.etat === etat).length;
      const plafond = compte("plafond");
      const inconnus = compte("inconnu") + compte("invalide");
      if (plafond > 0) {
        signaler({ ton: "erreur", titre: `${pluriel(plafond, "passeport express refusé", "passeports express refusés")} : plafond atteint`, detail: "La personne crée son passeport sur son téléphone, puis tu scannes son QR." });
      } else if (inconnus > 0) {
        signaler({ ton: "alerte", titre: `${pluriel(inconnus, "entrée non reconnue", "entrées non reconnues")} par le serveur`, detail: "QR périmé, d'un autre site, ou email déjà utilisé avec un autre téléphone : vérifie l'identité." });
      }
    } catch {
      setEnLigne(false);
    } finally {
      envoiEnCours.current = false;
    }
  }, [evenementId, cleFile, signaler]);

  useEffect(() => {
    const premier = setTimeout(charger, 0);
    const enLigneOn = () => {
      setEnLigne(true);
      charger();
      synchroniser();
    };
    const horsLigne = () => setEnLigne(false);
    window.addEventListener("online", enLigneOn);
    window.addEventListener("offline", horsLigne);
    const minuterie = setInterval(synchroniser, 10_000);
    return () => {
      window.removeEventListener("online", enLigneOn);
      window.removeEventListener("offline", horsLigne);
      clearInterval(minuterie);
      clearTimeout(premier);
    };
  }, [charger, synchroniser]);

  // Erreur du serveur au téléchargement : nouvel essai toutes les 15 s, sans rien demander.
  useEffect(() => {
    if (etatListe !== "serveur") return;
    const t = setInterval(charger, 15_000);
    return () => clearInterval(t);
  }, [etatListe, charger]);

  const ajouter = useCallback(
    (e: Element) => {
      setFile((f) => {
        const suivante = [...f, e];
        localStorage.setItem(cleFile, JSON.stringify(suivante));
        return suivante;
      });
      setTimeout(synchroniser, 50);
    },
    [cleFile, synchroniser],
  );

  const marquerPresent = (h: string) =>
    setListe((l) => (l ? { ...l, presents: l.presents + 1, participants: l.participants.map((p) => (p.h === h ? { ...p, s: "present" } : p)) } : l));

  const traiterQr = useCallback(
    async (data: string) => {
      if (!data.startsWith(PREFIXE)) {
        navigator.vibrate?.([80, 60, 80]);
        signaler({ ton: "erreur", titre: "QR non reconnu", detail: "Ce n'est pas un passeport Agora Tech. Cherche la personne par son nom." });
        return;
      }
      if (horsFenetre()) return;
      const h = await sha256(data);
      const p = listeRef.current?.participants.find((x) => x.h === h);
      if (p?.s === "present") {
        navigator.vibrate?.([80, 60, 80]);
        signaler({ ton: "alerte", titre: p.n, detail: "Déjà scanné : cette personne est déjà entrée." });
        return;
      }
      navigator.vibrate?.(80);
      ajouter({ cle: crypto.randomUUID(), type: "qr", jeton: data, le: Date.now() });
      if (p) {
        marquerPresent(h);
        signaler({ ton: "ok", titre: p.n, detail: p.s === "en_attente" ? "Était en liste d'attente : présence enregistrée." : "Présence enregistrée." });
      } else {
        signaler({ ton: "alerte", titre: "Passeport non inscrit à cet événement", detail: "Présence ajoutée, vérifiée à l'envoi." });
      }
    },
    [ajouter, signaler, horsFenetre],
  );

  // Caméra : une image toutes les 250 ms est lue par jsQR (fonctionne sur tous les navigateurs).
  useEffect(() => {
    if (!camera) return;
    let flux: MediaStream | null = null;
    let arret = false;
    let minuterie: ReturnType<typeof setTimeout>;
    let verrou: { release: () => Promise<void> } | null = null;
    (async () => {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!video.current || arret) return;
        video.current.srcObject = flux;
        await video.current.play();
        setErreurCamera(null);
        // L'écran reste allumé tant que la caméra tourne (sinon la veille coupe le scan entre deux arrivées).
        try {
          verrou = (await (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen")) ?? null;
        } catch {
          // Navigateur sans verrou d'écran : la caméra se rallume au retour (voir plus bas).
        }
        const boucle = () => {
          if (arret || !video.current || !toile.current) return;
          const v = video.current;
          if (v.videoWidth > 0) {
            // Image réduite à 640 px de large : bien assez pour lire un QR, beaucoup plus léger pour le téléphone.
            const c = toile.current;
            const echelle = Math.min(1, 640 / v.videoWidth);
            c.width = Math.round(v.videoWidth * echelle);
            c.height = Math.round(v.videoHeight * echelle);
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const img = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
              const d = dernierScan.current;
              if (code?.data && !(d && d.data === code.data && Date.now() - d.t < 3000)) {
                dernierScan.current = { data: code.data, t: Date.now() };
                traiterQr(code.data);
              }
            }
          }
          minuterie = setTimeout(boucle, 250);
        };
        boucle();
      } catch {
        setErreurCamera("Caméra indisponible : autorise-la dans les réglages du navigateur, ou cherche les personnes par leur nom.");
        setCamera(false);
      }
    })();
    return () => {
      arret = true;
      clearTimeout(minuterie);
      flux?.getTracks().forEach((t) => t.stop());
      verrou?.release().catch(() => {});
    };
  }, [camera, relance, traiterQr]);

  // Retour de veille : la caméra qui tournait repart seule (le téléphone l'avait coupée).
  useEffect(() => {
    const auRetour = () => {
      if (document.visibilityState === "visible" && camera) setRelance((n) => n + 1);
    };
    document.addEventListener("visibilitychange", auRetour);
    return () => document.removeEventListener("visibilitychange", auRetour);
  }, [camera]);

  // Caméra déjà autorisée sur ce téléphone : elle démarre seule à l'ouverture (un appui de moins à chaque
  // check-in, regard neuf du 19/12). Sans autorisation, le bouton « Activer la caméra » reste le seul moyen.
  useEffect(() => {
    let actif = true;
    navigator.permissions
      ?.query({ name: "camera" as PermissionName })
      .then((p) => {
        if (actif && p.state === "granted") setCamera(true);
      })
      .catch(() => {
        // Navigateur sans cette question (Safari ancien) : on garde le bouton.
      });
    return () => {
      actif = false;
    };
  }, []);

  const cocher = useCallback(
    (p: Participant) => {
      if (horsFenetre()) return;
      ajouter({ cle: crypto.randomUUID(), type: "manuel", h: p.h, le: Date.now() });
      setListe((l) => (l ? { ...l, presents: l.presents + 1, participants: l.participants.map((x) => (x.h === p.h ? { ...x, s: "present" } : x)) } : l));
      signaler({ ton: "ok", titre: p.n, detail: "Présence cochée à la main." });
      // Recherche vidée : la caméra revient pour la personne suivante.
      setRecherche("");
    },
    [ajouter, signaler, horsFenetre],
  );

  const envoyerExpress = (ev: React.FormEvent<HTMLFormElement>) => {
    // Pas d'action de formulaire : en cas d'erreur, React viderait les champs en pleine file d'accueil.
    ev.preventDefault();
    const formulaire = ev.currentTarget;
    const formData = new FormData(formulaire);
    const nom = String(formData.get("nom") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const telephone = String(formData.get("telephone") ?? "").trim();
    const manque = [
      nom.length < 2 && "le nom",
      !/^\S+@\S+\.\S+$/.test(email) && "un email valide",
      !/^\+?[0-9 ]{8,20}$/.test(telephone) && "un téléphone valide",
      formData.get("accord") !== "on" && "l'accord de la personne",
    ].filter(Boolean);
    if (!manque.length && horsFenetre()) return;
    if (manque.length) {
      signaler({ ton: "erreur", titre: "Passeport express incomplet", detail: `Il manque ${manque.join(", ")}. Rien n'a été effacé.` });
      return;
    }
    ajouter({ cle: crypto.randomUUID(), type: "express", nom, email, telephone, le: Date.now() });
    // Compteurs provisoires : la réponse du serveur les remplace (et signale un refus éventuel).
    setListe((l) => (l ? { ...l, presents: l.presents + 1, expressRestants: typeof l.expressRestants === "number" ? Math.max(0, l.expressRestants - 1) : l.expressRestants } : l));
    signaler({ ton: "ok", titre: nom, detail: navigator.onLine ? "Passeport créé, présence en cours d'envoi." : "Passeport gardé sur ce téléphone : il partira au retour du réseau." });
    formulaire.reset();
  };

  const terminer = () => {
    localStorage.removeItem(cleListe);
    localStorage.removeItem(cleFile);
    router.push("/communaute");
  };

  const filtres = (liste?.participants ?? []).filter((p) => recherche.trim().length >= 2 && p.n.toLowerCase().includes(recherche.trim().toLowerCase())).slice(0, 8);
  const enRecherche = recherche.trim().length >= 2;
  const recent = retour && maintenant - retour.le < DUREE_RETOUR_MS;
  const ilYa = retour ? Math.max(0, Math.round((maintenant - retour.le) / 1000)) : 0;
  const attente = file.length;

  // Ligne d'état du réseau et de l'envoi : en mots, jamais par la couleur seule.
  const etatReseau = !enLigne
    ? { classe: "bg-[#3d2c06] text-[#ffe08a]", point: "bg-[#f5b301]", texte: attente ? `Hors ligne · ${pluriel(attente, "présence gardée", "présences gardées")} sur ce téléphone` : "Hors ligne · le scan continue" }
    : attente
      ? { classe: "bg-white/10 text-white", point: "bg-[#91daff] motion-safe:animate-pulse", texte: `Envoi de ${pluriel(attente, "présence", "présences")}…` }
      : { classe: "bg-[#0e3b24] text-[#b6f5c8]", point: "bg-[#22c55e]", texte: "En ligne · tout est envoyé" };

  return (
    <div className="grid gap-4">
      {/* Où suis-je, et combien sont entrés. */}
      <div>
        <p className="text-base text-white/75">Check-in{horaire ? ` · ${horaire}` : ""}</p>
        <h1 className="mt-0.5 font-titre text-[1.75rem] leading-tight font-extrabold uppercase">{titre}</h1>
        <p className="mt-2 flex items-baseline gap-2" aria-live="polite">
          <b className="font-titre text-5xl font-extrabold tabular-nums">{liste ? liste.presents : "–"}</b>
          <span className="text-base text-white/85">
            {liste ? `${liste.presents > 1 ? "présents" : "présent"} sur ${pluriel(liste.confirmes, "inscrit", "inscrits")}` : "présents"}
          </span>
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-[#91daff]" style={{ width: `${liste?.confirmes ? Math.min(100, (liste.presents / liste.confirmes) * 100) : 0}%` }} />
        </div>
        <p role="status" className={`mt-3 inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-sm font-semibold ${etatReseau.classe}`}>
          <i aria-hidden className={`h-2.5 w-2.5 rounded-full ${etatReseau.point}`} />
          {etatReseau.texte}
        </p>
      </div>

      {/* Ce que la liste des inscrits permet ou non, dit en clair. */}
      {etatListe !== "ok" && !(etatListe === "attente" && liste) && (
        <div role="status" className="rounded-2xl bg-white/8 p-4 text-base">
          {etatListe === "attente" && !liste && <p>Téléchargement de la liste des inscrits…</p>}
          {etatListe === "lente" && (
            <p>La liste des inscrits met du temps à arriver (réseau lent). Tu peux déjà scanner : chaque présence est gardée et vérifiée à l&apos;envoi.</p>
          )}
          {etatListe === "serveur" && (
            <>
              <p>
                <b>{enLigne ? "Le serveur n'a pas répondu." : "Pas de réseau."}</b>{" "}
                {liste ? "La liste déjà gardée sur ce téléphone reste utilisable." : "Tu peux scanner quand même : les présences partiront ensuite, les noms s'afficheront au retour de la liste."}
              </p>
              <button type="button" onClick={charger} className="mt-2 inline-flex min-h-12 items-center rounded-full bg-white px-5 font-bold text-[#161519]">
                Réessayer maintenant
              </button>
            </>
          )}
          {etatListe === "session" && (
            <>
              <p><b>Ta session a expiré.</b> Les présences restent sur ce téléphone et partiront une fois reconnecté·e.</p>
              <a href={`/connexion?suite=${encodeURIComponent(chemin)}`} className="mt-2 inline-flex min-h-12 items-center rounded-full bg-white px-5 font-bold text-[#161519]">
                Me reconnecter
              </a>
            </>
          )}
          {etatListe === "ferme" && <p><b>Check-in fermé.</b> Il ouvre 24 h avant l&apos;événement et ferme 12 h après sa fin.</p>}
        </div>
      )}

      {ouverture !== null && maintenantPage > 0 && maintenantPage < ouverture && (
        <p className="rounded-2xl bg-white/8 p-4 text-base">
          <b>Les entrées comptent à partir de {heureLome.format(ouverture).replace(":", " h ")}.</b> D&apos;ici là, la liste est prête sur ce téléphone ; tu peux tester la caméra.
        </p>
      )}

      {/* Chercher par nom : toujours ouvert, c'est le recours quand un QR ne passe pas. */}
      <div className="grid gap-1.5">
        <label htmlFor="recherche-inscrit" className="text-base font-semibold">
          Le QR ne passe pas ? Cherche la personne
        </label>
        <div className="relative">
          <input
            ref={champRecherche}
            id="recherche-inscrit"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-describedby="recherche-aide"
            className="min-h-12 w-full rounded-xl bg-white pr-12 pl-3.5 text-base text-[#161519]"
          />
          {recherche && (
            <button
              type="button"
              onClick={() => {
                setRecherche("");
                champRecherche.current?.focus();
              }}
              aria-label="Effacer la recherche"
              className="absolute inset-y-0 right-0 grid w-12 place-items-center text-xl text-[#626262]"
            >
              ×
            </button>
          )}
        </div>
        <p id="recherche-aide" className="text-sm text-white/70">
          Prénom ou nom, 2 lettres minimum. Les noms n&apos;apparaissent qu&apos;après une recherche.
        </p>
      </div>

      {enRecherche ? (
        // Pendant une recherche, les résultats prennent la place de la caméra : ils restent visibles au-dessus du clavier.
        <ul className="grid gap-2" aria-label="Inscrits trouvés">
          {!liste && <li className="rounded-xl bg-white/8 px-4 py-3 text-base">La liste des inscrits n&apos;est pas encore sur ce téléphone.</li>}
          {liste && filtres.length === 0 && (
            <li className="rounded-xl bg-white/8 px-4 py-3 text-base">
              Personne à ce nom parmi les inscrits. Sans inscription ni passeport : passeport express ci-dessous.
            </li>
          )}
          {filtres.map((p) => (
            <li key={p.h} className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-white/8 py-1.5 pr-1.5 pl-4">
              <span className="min-w-0 text-base">
                <b className="block truncate">{p.n}</b>
                {p.s === "en_attente" && <span className="text-sm text-[#ffe08a]">En liste d&apos;attente</span>}
              </span>
              {p.s === "present" ? (
                <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-[#b6f5c8]">
                  <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-[3]"><path d={PICTO.ok} /></svg>
                  Déjà entrée
                </span>
              ) : (
                <button type="button" onClick={() => cocher(p)} className="min-h-12 shrink-0 rounded-full bg-laterite px-5 text-base font-bold text-white active:scale-[0.97]">
                  Valider l&apos;entrée
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="relative grid aspect-[4/3] max-h-[300px] w-full place-items-center overflow-hidden rounded-[24px] bg-[#191f23]">
          <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${camera ? "" : "hidden"}`} />
          <canvas ref={toile} className="hidden" />
          <span aria-hidden className="pointer-events-none absolute inset-5 rounded-[20px] border-[5px] border-[#91daff]/80 [mask:linear-gradient(#000_0_0)_top/100%_28%_no-repeat,linear-gradient(#000_0_0)_bottom/100%_28%_no-repeat]" />
          {!camera && (
            <button type="button" onClick={() => setCamera(true)} className="relative z-10 min-h-14 rounded-full bg-laterite px-7 text-lg font-bold text-white">
              Activer la caméra
            </button>
          )}
          {camera && (
            <button type="button" onClick={() => setCamera(false)} className="absolute right-3 bottom-3 z-10 min-h-11 rounded-full bg-black/60 px-4 text-sm font-bold text-white">
              Couper la caméra
            </button>
          )}
        </div>
      )}
      {erreurCamera && <p className="text-base text-[#ffe08a]">{erreurCamera}</p>}

      {/* Dernier résultat : place toujours réservée (rien ne saute sous le doigt), daté, estompé après 8 s. */}
      <div
        role={retour?.ton === "erreur" && recent ? "alert" : "status"}
        className={`flex min-h-[5.5rem] items-start gap-3 rounded-[20px] p-4 ring-2 transition-colors motion-reduce:transition-none ${retour && recent ? FOND[retour.ton] : "bg-white/5 ring-white/10"}`}
      >
        {retour && recent ? (
          <>
            <span aria-hidden className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${PASTILLE[retour.ton]}`}>
              <svg viewBox="0 0 24 24" className="h-6 w-6 fill-none stroke-current stroke-[3] [stroke-linecap:round] [stroke-linejoin:round]"><path d={PICTO[retour.ton]} /></svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold tracking-wide uppercase">{MOT[retour.ton]}</span>
              <b className="block text-lg leading-snug">{retour.titre}</b>
              {retour.detail && <span className="block text-base text-white/85">{retour.detail}</span>}
            </span>
          </>
        ) : (
          <span className="text-base text-white/75">
            Prêt pour la personne suivante.
            {retour && (
              <span className="block text-sm text-white/55">
                Dernier : {retour.titre} ({MOT[retour.ton].toLowerCase()}), il y a {ilYa < 60 ? `${ilYa} s` : `${Math.round(ilYa / 60)} min`}.
              </span>
            )}
          </span>
        )}
      </div>

      <details className="rounded-[20px] bg-white/8 p-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-base font-bold [&::-webkit-details-marker]:hidden">
          <span>Personne sans passeport : passeport express</span>
          {typeof liste?.expressRestants === "number" && <span className="shrink-0 text-sm font-semibold text-white/70">{liste.expressRestants} restant{liste.expressRestants > 1 ? "s" : ""}</span>}
        </summary>
        <p className="mt-2 text-sm text-white/75">
          Nombre limité par événement. Si possible, la personne crée elle-même son passeport sur son téléphone : c&apos;est plus fiable.
        </p>
        <form onSubmit={envoyerExpress} className="mt-3 grid gap-3" noValidate>
          <label className="grid gap-1 text-base font-semibold">
            Nom complet
            <input name="nom" autoComplete="off" className="min-h-12 rounded-xl bg-white px-3.5 font-normal text-[#161519]" />
          </label>
          <label className="grid gap-1 text-base font-semibold">
            Email
            <input name="email" type="email" inputMode="email" autoComplete="off" className="min-h-12 rounded-xl bg-white px-3.5 font-normal text-[#161519]" />
          </label>
          <label className="grid gap-1 text-base font-semibold">
            Téléphone
            <input name="telephone" type="tel" inputMode="tel" autoComplete="off" aria-describedby="express-tel-aide" className="min-h-12 rounded-xl bg-white px-3.5 font-normal text-[#161519]" />
            <span id="express-tel-aide" className="text-sm font-normal text-white/70">Avec l&apos;indicatif, par exemple +228 90 00 00 00.</span>
          </label>
          <label className="flex min-h-11 items-start gap-3 text-base">
            <input type="checkbox" name="accord" className="mt-1 h-5 w-5 shrink-0 accent-laterite" />
            La personne accepte qu&apos;Agora Tech garde ces informations (passeport, impact).
          </label>
          <button type="submit" className="min-h-12 rounded-full bg-laterite px-5 text-base font-bold text-white">
            Créer le passeport et valider l&apos;entrée
          </button>
        </form>
      </details>

      {attente > 0 && enLigne && (
        <button type="button" onClick={synchroniser} className="min-h-12 rounded-full bg-white/10 px-5 text-base font-bold">
          Envoyer maintenant {pluriel(attente, "présence", "présences")}
        </button>
      )}

      {/* Fin du check-in : à part, en bas, jamais voisine d'une action fréquente ; récapitulatif avant d'effacer. */}
      <div className="mt-6 border-t border-white/15 pt-5">
        {!fin ? (
          <button type="button" onClick={() => setFin(true)} className="min-h-12 w-full rounded-full border border-white/30 px-5 text-base font-bold">
            Terminer le check-in…
          </button>
        ) : (
          <div role="group" aria-labelledby="titre-fin" className="grid gap-3 rounded-[20px] bg-white p-4 text-[#161519]">
            <p id="titre-fin" className="text-lg font-bold">Terminer le check-in de ce téléphone ?</p>
            <ul className="grid gap-1 text-base">
              <li>{liste ? `${pluriel(liste.presents, "présence enregistrée", "présences enregistrées")}.` : "Liste des inscrits absente de ce téléphone."}</li>
              <li className={attente ? "font-bold text-[#b42318]" : ""}>
                {attente
                  ? `${pluriel(attente, "présence n'est pas encore envoyée", "présences ne sont pas encore envoyées")} : ${attente > 1 ? "elles seront perdues" : "elle sera perdue"}.`
                  : "Tout est envoyé."}
              </li>
              <li>La liste des inscrits sera effacée de ce téléphone.{!enLigne ? " Sans réseau, tu ne pourras pas la retélécharger." : ""}</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setFin(false)} className="min-h-12 flex-1 rounded-full bg-[#161519] px-5 text-base font-bold text-white">
                Continuer le check-in
              </button>
              <button type="button" onClick={terminer} className={`min-h-12 flex-1 rounded-full border-2 px-5 text-base font-bold ${attente ? "border-[#b42318] text-[#b42318]" : "border-[#161519]"}`}>
                {attente ? `Effacer quand même (${attente} perdue${attente > 1 ? "s" : ""})` : "Effacer et quitter"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
