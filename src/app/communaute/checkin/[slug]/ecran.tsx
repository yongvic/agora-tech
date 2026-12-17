"use client";

import jsQR from "jsqr";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type Participant = { h: string; n: string; s: "inscrit" | "en_attente" | "present" };
type Liste = { participants: Participant[]; presents: number; confirmes: number; expressRestants?: number };
type Element =
  | { cle: string; type: "qr"; jeton: string; le: number }
  | { cle: string; type: "manuel"; h: string; le: number }
  | { cle: string; type: "express"; nom: string; email: string; telephone: string; le: number };
type Retour = { ton: "ok" | "alerte" | "erreur"; titre: string; detail?: string };

const PREFIXE = "AGORA:";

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

// R-05 Mode check-in : tout est d'abord enregistré sur le téléphone, puis envoyé dès que le réseau le permet.
export function EcranCheckin({ evenementId, titre }: { evenementId: string; titre: string }) {
  const router = useRouter();
  const cleListe = `agora-checkin-liste-${evenementId}`;
  const cleFile = `agora-checkin-file-${evenementId}`;
  const [liste, setListe] = useState<Liste | null>(null);
  // Tant que le premier téléchargement n'a pas répondu, on dit « téléchargement », pas « 0 inscrit ».
  const [chargement, setChargement] = useState(true);
  const [file, setFile] = useState<Element[]>([]);
  const [enLigne, setEnLigne] = useState(true);
  const [retour, setRetour] = useState<Retour | null>(null);
  const [recherche, setRecherche] = useState("");
  const [camera, setCamera] = useState(false);
  const [erreurCamera, setErreurCamera] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const dernierScan = useRef<{ data: string; t: number } | null>(null);
  const envoiEnCours = useRef(false);
  // La liste est lue via une référence dans le traitement du scan : sinon la caméra redémarrerait à chaque scan.
  const listeRef = useRef<Liste | null>(null);
  useEffect(() => {
    listeRef.current = liste;
  }, [liste]);

  // Liste et file gardées sur le téléphone : la page continue de fonctionner sans réseau.
  // (lecture différée d'un tour : le stockage du téléphone n'existe pas pendant le rendu serveur)
  useEffect(() => {
    const t = setTimeout(() => {
      setListe(lire<Liste | null>(cleListe, null));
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
    try {
      const r = await fetch(`/api/checkin/${evenementId}`, { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        setListe({ participants: d.participants, presents: d.presents, confirmes: d.confirmes, expressRestants: d.expressRestants });
        setChargement(false);
      } else if (r.status === 401) {
        setRetour({ ton: "erreur", titre: "Session expirée", detail: "Reconnecte-toi : les présences restent sur ce téléphone et partiront ensuite." });
      } else if (r.status === 403) {
        setRetour({ ton: "erreur", titre: "Check-in fermé ou accès refusé", detail: "Il ouvre 24 h avant l'événement et ferme 12 h après sa fin." });
        // Check-in fermé et plus rien à envoyer : la liste des inscrits n'a plus à rester sur le téléphone.
        if (r.status === 403 && lire<Element[]>(cleFile, []).length === 0) {
          localStorage.removeItem(cleListe);
          setListe(null);
        }
      }
    } catch {
      setEnLigne(false);
    } finally {
      setChargement(false);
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
        setRetour({ ton: "erreur", titre: "Session expirée", detail: "Reconnecte-toi : les présences restent sur ce téléphone et partiront ensuite." });
        return;
      }
      if (r.status === 403) {
        setRetour({ ton: "erreur", titre: "Envoi refusé", detail: "L'envoi ferme 72 h après l'événement. Préviens l'IFT avant d'effacer la file." });
        return;
      }
      if (!r.ok) return;
      const d = await r.json();
      const traites = new Set<string>(d.resultats.map((x: { cle: string }) => x.cle));
      setFile((f) => f.filter((e) => !traites.has(e.cle)));
      setListe({ participants: d.participants, presents: d.presents, confirmes: d.confirmes, expressRestants: d.expressRestants });
      const compte = (etat: string) => d.resultats.filter((x: { etat: string }) => x.etat === etat).length;
      const plafond = compte("plafond");
      const inconnus = compte("inconnu") + compte("invalide");
      if (plafond > 0) {
        setRetour({ ton: "erreur", titre: `${plafond} passeport(s) express refusé(s) : plafond atteint`, detail: "La personne crée son passeport sur son téléphone, puis vous scannez son QR." });
      } else if (inconnus > 0) {
        setRetour({ ton: "alerte", titre: `${inconnus} entrée(s) non reconnue(s) par le serveur`, detail: "QR expiré, autre site, ou email déjà utilisé avec un autre téléphone : vérifiez l'identité." });
      }
    } catch {
      setEnLigne(false);
    } finally {
      envoiEnCours.current = false;
    }
  }, [evenementId, cleFile]);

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
      navigator.vibrate?.(80);
      if (!data.startsWith(PREFIXE)) {
        setRetour({ ton: "erreur", titre: "QR non reconnu", detail: "Ce n'est pas un passeport Agora Tech." });
        return;
      }
      const h = await sha256(data);
      const p = listeRef.current?.participants.find((x) => x.h === h);
      if (p?.s === "present") {
        setRetour({ ton: "alerte", titre: "Déjà scanné", detail: p.n });
        return;
      }
      ajouter({ cle: crypto.randomUUID(), type: "qr", jeton: data, le: Date.now() });
      if (p) {
        marquerPresent(h);
        setRetour({ ton: "ok", titre: p.n, detail: p.s === "en_attente" ? "Présent (était en liste d'attente)" : "Présence enregistrée" });
      } else {
        setRetour({ ton: "alerte", titre: "Passeport non inscrit", detail: "Présence ajoutée, vérifiée à l'envoi." });
      }
    },
    [ajouter],
  );

  // Caméra : une image toutes les 250 ms est lue par jsQR (fonctionne sur tous les navigateurs).
  useEffect(() => {
    if (!camera) return;
    let flux: MediaStream | null = null;
    let arret = false;
    let minuterie: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!video.current || arret) return;
        video.current.srcObject = flux;
        await video.current.play();
        setErreurCamera(null);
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
        setErreurCamera("Caméra indisponible : autorisez-la, ou cochez les présences dans la liste.");
        setCamera(false);
      }
    })();
    return () => {
      arret = true;
      clearTimeout(minuterie);
      flux?.getTracks().forEach((t) => t.stop());
    };
  }, [camera, traiterQr]);

  const envoyerExpress = (ev: React.FormEvent<HTMLFormElement>) => {
    // Pas d'action de formulaire : en cas d'erreur, React viderait les champs en pleine file d'accueil.
    ev.preventDefault();
    const formulaire = ev.currentTarget;
    const formData = new FormData(formulaire);
    const nom = String(formData.get("nom") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const telephone = String(formData.get("telephone") ?? "").trim();
    if (nom.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || !/^\+?[0-9 ]{8,20}$/.test(telephone) || formData.get("accord") !== "on") {
      setRetour({ ton: "erreur", titre: "Passeport express incomplet", detail: "Nom, email, téléphone valides et accord de la personne." });
      return;
    }
    ajouter({ cle: crypto.randomUUID(), type: "express", nom, email, telephone, le: Date.now() });
    // Compteurs provisoires : la réponse du serveur les remplace (et signale un refus éventuel).
    setListe((l) => (l ? { ...l, presents: l.presents + 1, expressRestants: typeof l.expressRestants === "number" ? Math.max(0, l.expressRestants - 1) : l.expressRestants } : l));
    setRetour({ ton: "ok", titre: nom, detail: navigator.onLine ? "Présence enregistrée, envoi en cours" : "Enregistrée sur ce téléphone, partira au retour du réseau" });
    formulaire.reset();
  };

  const filtres = (liste?.participants ?? []).filter((p) => recherche.length >= 2 && p.n.toLowerCase().includes(recherche.toLowerCase())).slice(0, 8);
  const couleurRetour = { ok: "border-succes", alerte: "border-alerte", erreur: "border-danger" };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-xs font-semibold uppercase ${enLigne ? "bg-[#15803d]/20 text-[#86efac]" : "bg-[#b45309]/25 text-[#fcd9a8]"}`}
          role="status"
        >
          <i className={`h-2 w-2 rounded-full ${enLigne ? "bg-[#22c55e]" : "bg-[#f59e0b]"}`} />
          {enLigne ? "En ligne" : "Hors ligne"} · {file.length} en attente d&apos;envoi
        </span>
        {!liste && (
          <span role="status" className="text-sm text-white/80">
            {chargement ? "Téléchargement de la liste des inscrits…" : "Liste des inscrits absente : ouvre cette page avec du réseau, puis elle restera sur le téléphone."}
          </span>
        )}
      </div>

      <div>
        <p className="font-mono text-xs uppercase text-white/60">Check-in · {titre}</p>
        <p className="mt-1 flex items-baseline gap-2">
          <b className="font-titre text-4xl font-extrabold">{liste ? liste.presents : "…"}</b>
          <span className="font-mono text-xs uppercase text-white/75">{liste ? `présents · ${liste.confirmes} inscrits` : "présents"}</span>
        </p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-laterite-vif" style={{ width: `${liste?.confirmes ? Math.min(100, (liste.presents / liste.confirmes) * 100) : 0}%` }} />
        </div>
      </div>

      <div className="relative grid aspect-square max-h-[320px] w-full place-items-center overflow-hidden rounded-[28px] bg-[#191f23]">
        <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${camera ? "" : "hidden"}`} />
        <canvas ref={toile} className="hidden" />
        <span aria-hidden className="pointer-events-none absolute inset-6 rounded-[22px] border-[5px] border-laterite-vif/80 [mask:linear-gradient(#000_0_0)_top/100%_28%_no-repeat,linear-gradient(#000_0_0)_bottom/100%_28%_no-repeat]" />
        {!camera && (
          <button type="button" onClick={() => setCamera(true)} className="relative z-10 min-h-12 rounded-full bg-laterite px-6 font-bold text-white">
            Activer la caméra
          </button>
        )}
      </div>
      {erreurCamera && <p className="text-sm text-[#fcd9a8]">{erreurCamera}</p>}

      {retour && (
        <div role={retour.ton === "erreur" ? "alert" : "status"} className={`rounded-[20px] border-l-[6px] bg-white p-4 text-[#161519] ${couleurRetour[retour.ton]}`}>
          <b className="block">{retour.titre}</b>
          {retour.detail && <span className="font-mono text-xs uppercase text-[#626262]">{retour.detail}</span>}
        </div>
      )}

      <details className="rounded-[20px] bg-white/8 p-4">
        <summary className="cursor-pointer font-bold">Chercher un inscrit par son nom</summary>
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder="2 lettres minimum"
          aria-label="Nom de l'inscrit"
          className="mt-3 min-h-11 w-full rounded-xl bg-white px-3 text-[#161519]"
        />
        <ul className="mt-2 grid gap-1.5">
          {filtres.map((p) => (
            <li key={p.h} className="flex items-center justify-between gap-2 rounded-xl bg-white/8 px-3 py-2">
              <span>
                {p.n}
                {p.s === "en_attente" && <span className="ml-2 font-mono text-xs uppercase text-[#fcd9a8]">attente</span>}
              </span>
              {p.s === "present" ? (
                <span className="font-mono text-xs uppercase text-[#86efac]">Présent</span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    ajouter({ cle: crypto.randomUUID(), type: "manuel", h: p.h, le: Date.now() });
                    marquerPresent(p.h);
                    setRetour({ ton: "ok", titre: p.n, detail: "Présence cochée à la main" });
                  }}
                  className="min-h-11 rounded-full bg-laterite px-4 text-sm font-bold text-white"
                >
                  Présent
                </button>
              )}
            </li>
          ))}
        </ul>
      </details>

      <details className="rounded-[20px] bg-white/8 p-4">
        <summary className="cursor-pointer font-bold">
          + Passeport express (personne sans passeport)
          {typeof liste?.expressRestants === "number" && (
            <span className="ml-2 font-mono text-xs font-normal uppercase text-white/65">{liste.expressRestants} restant(s)</span>
          )}
        </summary>
        <p className="mt-2 text-xs text-white/70">
          Nombre limité par événement. Si possible, la personne crée elle-même son passeport sur son téléphone : c&apos;est plus fiable.
        </p>
        <form onSubmit={envoyerExpress} className="mt-3 grid gap-2" noValidate>
          <input name="nom" placeholder="Nom complet" aria-label="Nom complet" className="min-h-11 rounded-xl bg-white px-3 text-[#161519]" />
          <input name="email" type="email" placeholder="Email" aria-label="Email" className="min-h-11 rounded-xl bg-white px-3 text-[#161519]" />
          <input name="telephone" type="tel" inputMode="tel" placeholder="+228 90 00 00 00" aria-label="Téléphone" className="min-h-11 rounded-xl bg-white px-3 text-[#161519]" />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="accord" className="mt-0.5 h-5 w-5 accent-laterite" />
            La personne accepte qu&apos;Agora Tech garde ces informations (passeport, impact).
          </label>
          <button type="submit" className="min-h-11 rounded-full bg-laterite px-4 font-bold text-white">
            Créer et marquer présent
          </button>
        </form>
      </details>

      {file.length > 0 && (
        <button type="button" onClick={synchroniser} className="min-h-11 rounded-full bg-white/10 px-4 text-sm font-bold">
          Envoyer maintenant ({file.length})
        </button>
      )}

      {/* Données personnelles : la liste des inscrits ne reste pas sur le téléphone après l'événement. */}
      <button
        type="button"
        onClick={() => {
          // Des présences pas encore envoyées seraient perdues : on demande confirmation.
          if (file.length > 0 && !window.confirm(`${file.length} présence(s) n'ont pas encore été envoyées et seront perdues. Effacer quand même ?`)) return;
          localStorage.removeItem(cleListe);
          localStorage.removeItem(cleFile);
          router.push("/communaute");
        }}
        className="min-h-11 rounded-full border border-white/25 px-4 text-sm font-bold"
      >
        {file.length > 0 ? `Terminer et effacer (${file.length} non envoyée${file.length > 1 ? "s" : ""})` : "Terminer le check-in et effacer la liste du téléphone"}
      </button>
    </div>
  );
}
