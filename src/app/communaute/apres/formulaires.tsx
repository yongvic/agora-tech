"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { compresser } from "@/components/choix-affiche";
import { BoutonPilule, Champ, MessageErreur, ZoneTexte } from "@/components/ui";
import { ajouterMedia, ajouterPhoto, analyserEmargement, confirmerEmargement, redigerCompteRenduIA, enregistrerBilan, enregistrerCompteRendu, type EtatApres, type ResultatEmargement } from "./actions";
import { sansReinitialiser, useViderApresSucces } from "@/components/envoi-formulaire";
import { useBrouillon } from "@/components/brouillon";

function Retour({ etat, ok }: { etat: EtatApres; ok: string }) {
  if (etat.ok)
    return (
      <p role="status" className="rounded-xl bg-ift-doux px-3.5 py-2.5 text-sm font-semibold">
        {etat.message ?? ok}
      </p>
    );
  if (etat.message) return <MessageErreur>{etat.message}</MessageErreur>;
  return null;
}

export function FormulaireBilan({ evenementId, valeurs, cleBrouillon }: { evenementId: string; valeurs: { pointsForts?: string | null; difficultes?: string | null; besoins?: string | null }; cleBrouillon: string }) {
  const [etat, action, enCours] = useActionState(enregistrerBilan, {} as EtatApres);
  const formulaire = useRef<HTMLFormElement>(null);
  const { bandeau, marquerEnvoi } = useBrouillon(formulaire, cleBrouillon, { retour: etat });
  const envoyer = sansReinitialiser(action);
  return (
    <form ref={formulaire} action={action} onSubmit={(ev) => { marquerEnvoi(ev); envoyer(ev); }} className="grid gap-3">
      <input type="hidden" name="evenementId" value={evenementId} />
      {bandeau}
      <Retour etat={etat} ok="Bilan enregistré." />
      <ZoneTexte label="Ce qui a bien marché" name="pointsForts" rows={3} defaultValue={valeurs.pointsForts ?? ""} />
      <ZoneTexte label="Difficultés rencontrées" name="difficultes" rows={3} defaultValue={valeurs.difficultes ?? ""} />
      <ZoneTexte label="Besoins pour la prochaine fois (matériel, salle, IFT…)" name="besoins" rows={3} defaultValue={valeurs.besoins ?? ""} />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Enregistrement…" : "Enregistrer le bilan"}
      </BoutonPilule>
    </form>
  );
}

export function FormulaireCompteRendu({ evenementId, contenu, publie, ia, cleBrouillon }: { evenementId: string; contenu: string; publie: boolean; ia: boolean; cleBrouillon: string }) {
  const [etat, action, enCours] = useActionState(enregistrerCompteRendu, {} as EtatApres);
  const formulaire = useRef<HTMLFormElement>(null);
  const { bandeau, marquerEnvoi } = useBrouillon(formulaire, cleBrouillon, { retour: etat });
  const envoyer = sansReinitialiser(action);
  function poserTexte(texte: string) {
    const zone = formulaire.current?.elements.namedItem("contenu") as HTMLTextAreaElement | null;
    if (!zone) return;
    if (zone.value.trim() && !window.confirm("Remplacer le texte actuel par la proposition de l'IA ?")) return;
    zone.value = texte;
    zone.dispatchEvent(new Event("input", { bubbles: true })); // gardé dans le brouillon de l'appareil
    zone.focus();
  }
  return (
    <form ref={formulaire} action={action} onSubmit={(ev) => { marquerEnvoi(ev); envoyer(ev); }} className="grid gap-3">
      <input type="hidden" name="evenementId" value={evenementId} />
      {bandeau}
      <Retour etat={etat} ok="Compte rendu enregistré." />
      {ia && <AideRedaction evenementId={evenementId} onTexte={poserTexte} />}
      <ZoneTexte
        label="Compte rendu"
        name="contenu"
        rows={10}
        defaultValue={contenu}
        aide="Ce qui a été présenté, les échanges, les ressources partagées, la suite prévue."
      />
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="publier" value="non" disabled={enCours} className="min-h-11 rounded-full border-[1.5px] border-trait px-5 text-sm font-bold">
          Enregistrer le brouillon
        </button>
        <BoutonPilule type="submit" name="publier" value="oui" disabled={enCours}>
          {publie ? "Mettre à jour la version publiée" : "Publier sur la page de l'événement"}
        </BoutonPilule>
      </div>
    </form>
  );
}

export function FormulaireMedia({ evenementId, types }: { evenementId: string; types: Record<string, string> }) {
  const [etat, action, enCours] = useActionState(ajouterMedia, {} as EtatApres);
  const formulaire = useViderApresSucces(etat);
  return (
    <form ref={formulaire} action={action} onSubmit={sansReinitialiser(action)} className="grid gap-3">
      <input type="hidden" name="evenementId" value={evenementId} />
      <Retour etat={etat} ok="Lien ajouté." />
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <div className="grid gap-1.5">
          <label htmlFor="type-media" className="libelle">Type</label>
          <select id="type-media" name="type" className="min-h-12 rounded-xl border-[1.5px] border-trait bg-surface px-3">
            {Object.entries(types).map(([cle, libelle]) => (
              <option key={cle} value={cle}>{libelle}</option>
            ))}
          </select>
        </div>
        <Champ label="Titre" name="titre" id="titre-media" placeholder="Photos de l'atelier" />
      </div>
      <Champ label="Lien (Google Photos, Drive, YouTube, GitHub…)" name="url" id="url-media" type="url" placeholder="https://" />
      <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
        {enCours ? "Ajout…" : "Ajouter le lien"}
      </BoutonPilule>
    </form>
  );
}

// Photo de la feuille d'émargement papier : l'IA lit les noms, le responsable confirme qui était là.
export function FormulaireEmargement({ evenementId }: { evenementId: string }) {
  const [lecture, setLecture] = useState<{ enCours?: boolean; resultat?: ResultatEmargement }>({});
  const [etat, action, enCours] = useActionState(confirmerEmargement, {} as EtatApres);
  async function choisir(fichier: File | undefined) {
    if (!fichier) return;
    setLecture({ enCours: true });
    const d = new FormData();
    d.set("evenementId", evenementId);
    d.set("photo", await compresser(fichier, 2200));
    try {
      setLecture({ resultat: await analyserEmargement(d) });
    } catch {
      setLecture({ resultat: { ok: false, message: "Lecture impossible pour le moment. Réessaie dans un instant." } });
    }
  }
  const r = lecture.resultat;
  const retrouves = r?.ok ? r.lignes.filter((l) => l.userId) : [];
  const inconnus = r?.ok ? r.lignes.filter((l) => !l.userId) : [];
  return (
    <div className="grid gap-3">
      <label className="bouton-secondaire min-h-12 cursor-pointer justify-self-start rounded-full px-5 font-semibold">
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(e) => choisir(e.target.files?.[0])} disabled={lecture.enCours} />
        {lecture.enCours ? "Lecture de la feuille…" : "Photographier la feuille"}
      </label>
      {r && !r.ok && <MessageErreur>{r.message}</MessageErreur>}
      {r?.ok && (
        <form action={action} onSubmit={sansReinitialiser(action)} className="grid gap-3">
          <input type="hidden" name="evenementId" value={evenementId} />
          <Retour etat={etat} ok="Présences ajoutées." />
          <p className="text-sm text-encre-2">
            {r.lignes.length} ligne{r.lignes.length > 1 ? "s" : ""} lue{r.lignes.length > 1 ? "s" : ""}, {retrouves.length} inscrit{retrouves.length > 1 ? "s" : ""} retrouvé{retrouves.length > 1 ? "s" : ""}. Décoche toute personne qui n&apos;était pas là.
          </p>
          {retrouves.length > 0 && (
            <ul className="grid gap-2">
              {retrouves.map((l) => (
                <li key={l.userId}>
                  <label className="flex min-h-11 items-center gap-3 rounded-xl border-[1.5px] border-trait p-3">
                    <input type="checkbox" name="userId" value={l.userId!} defaultChecked={l.certitude === "forte" || l.certitude === "nom"} className="h-5 w-5 accent-laterite" />
                    <span className="min-w-0">
                      <b className="block">{l.compte}</b>
                      <span className="text-xs text-encre-2">Écrit : « {l.nom} »{l.certitude === "forte" ? " · email ou téléphone identique" : " · même nom"}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {inconnus.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">{inconnus.length} nom{inconnus.length > 1 ? "s" : ""} non retrouvé{inconnus.length > 1 ? "s" : ""} parmi les inscrits</summary>
              <p className="mt-2 text-encre-2">{inconnus.map((l) => l.nom).join(", ")}</p>
              <p className="mt-1 text-xs text-encre-2">Sans inscription, une présence ne peut pas être comptée : ces personnes peuvent créer leur passeport pour la prochaine fois.</p>
            </details>
          )}
          {retrouves.length > 0 && (
            <BoutonPilule type="submit" disabled={enCours} className="justify-self-start">
              {enCours ? "Enregistrement…" : "Confirmer les présences"}
            </BoutonPilule>
          )}
        </form>
      )}
      <p className="text-xs text-encre-2">La photo sert seulement à la lecture : elle n&apos;est pas conservée.</p>
    </div>
  );
}

// Notes rapides ou mémo vocal → brouillon de compte rendu, que le responsable relit avant de publier.
function AideRedaction({ evenementId, onTexte }: { evenementId: string; onTexte: (t: string) => void }) {
  const [notes, setNotes] = useState("");
  const [audio, setAudio] = useState<File | null>(null);
  const [enregistre, setEnregistre] = useState<{ debut: number } | null>(null);
  const [etat, setEtat] = useState<{ enCours?: boolean; message?: string }>({});
  const enregistreur = useRef<MediaRecorder | null>(null);

  async function demarrer() {
    try {
      const flux = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(flux, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
      const morceaux: Blob[] = [];
      rec.ondataavailable = (e) => morceaux.push(e.data);
      rec.onstop = () => {
        flux.getTracks().forEach((t) => t.stop());
        const mime = (rec.mimeType || "audio/webm").split(";")[0];
        setAudio(new File(morceaux, `memo.${mime.includes("mp4") ? "m4a" : mime.split("/")[1]}`, { type: mime }));
        setEnregistre(null);
      };
      rec.start(1000);
      enregistreur.current = rec;
      setEnregistre({ debut: Date.now() });
      // 10 minutes au plus : au-delà, le fichier dépasserait la taille d'envoi.
      setTimeout(() => rec.state === "recording" && rec.stop(), 10 * 60_000);
    } catch {
      setEtat({ message: "Micro indisponible : autorise-le dans ton navigateur, ou joins un fichier audio." });
    }
  }

  async function rediger() {
    setEtat({ enCours: true });
    const d = new FormData();
    d.set("evenementId", evenementId);
    d.set("notes", notes);
    if (audio) d.set("audio", audio);
    try {
      const r = await redigerCompteRenduIA(d);
      if (!r.ok) return setEtat({ message: r.message });
      onTexte(r.texte);
      setEtat({ message: "Brouillon proposé ci-dessous : relis-le et corrige-le avant de publier." });
    } catch {
      setEtat({ message: "Rédaction impossible pour le moment. Réessaie dans un instant." });
    }
  }

  return (
    <details className="rounded-xl border-[1.5px] border-trait p-4">
      <summary className="cursor-pointer font-semibold">Rédiger avec l&apos;IA, à partir de notes ou d&apos;un mémo vocal</summary>
      <div className="mt-3 grid gap-3">
        <label htmlFor={`notes-${evenementId}`} className="libelle">Tes notes, en vrac</label>
        <textarea
          id={`notes-${evenementId}`}
          rows={4}
          maxLength={6000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ex. : démo Flutter par Ama, 3 apps montées en binômes, questions sur le déploiement, prochain atelier en janvier."
          className="rounded-xl border-[1.5px] border-trait bg-surface p-3 text-[15px]"
        />
        <div className="flex flex-wrap items-center gap-2">
          {enregistre ? (
            <button type="button" onClick={() => enregistreur.current?.stop()} className="bouton-secondaire min-h-11 rounded-full px-4 text-sm font-bold">
              <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" /> Arrêter le mémo
            </button>
          ) : (
            <button type="button" onClick={demarrer} className="bouton-secondaire min-h-11 rounded-full px-4 text-sm font-bold">
              Enregistrer un mémo vocal
            </button>
          )}
          <label className="bouton-secondaire min-h-11 cursor-pointer rounded-full px-4 text-sm font-bold">
            <input type="file" accept="audio/*" className="sr-only" onChange={(e) => setAudio(e.target.files?.[0] ?? null)} />
            Joindre un fichier audio
          </label>
          {audio && (
            <span className="flex items-center gap-2 text-sm">
              <span className="font-mono text-xs">{audio.name} · {Math.max(1, Math.round(audio.size / 1024))} Ko</span>
              <button type="button" onClick={() => setAudio(null)} className="min-h-11 px-2 font-bold text-encre-2">Retirer</button>
            </span>
          )}
        </div>
        <button type="button" onClick={rediger} disabled={etat.enCours || Boolean(enregistre) || (!audio && notes.trim().length < 30)} className="bouton-secondaire min-h-12 justify-self-start rounded-full px-5 font-bold disabled:opacity-50">
          {etat.enCours ? "Rédaction en cours…" : "Proposer un compte rendu"}
        </button>
        {etat.message && <p role="status" aria-live="polite" className="text-sm text-encre-2">{etat.message}</p>}
        <p className="text-xs text-encre-2">Le mémo sert seulement à la rédaction : il n&apos;est pas conservé.</p>
      </div>
    </details>
  );
}

// Envoi de plusieurs photos : chacune est réduite à 1 600 px dans le navigateur puis envoyée à son tour,
// pour rester sous la taille maximale d'une requête.
export function EnvoiPhotos({ evenementId, restantes }: { evenementId: string; restantes: number }) {
  const router = useRouter();
  const [avancement, setAvancement] = useState<{ fait: number; total: number } | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);

  async function envoyer(e: React.ChangeEvent<HTMLInputElement>) {
    const fichiers = [...(e.target.files ?? [])].slice(0, restantes);
    e.target.value = "";
    if (!fichiers.length) return;
    setErreurs([]);
    const problemes: string[] = [];
    for (let i = 0; i < fichiers.length; i++) {
      setAvancement({ fait: i, total: fichiers.length });
      try {
        const petite = await compresser(fichiers[i], 1600);
        const image = await createImageBitmap(petite).catch(() => null);
        const d = new FormData();
        d.set("evenementId", evenementId);
        d.set("photo", petite);
        if (image) {
          d.set("largeur", String(image.width));
          d.set("hauteur", String(image.height));
          image.close();
        }
        const r = await ajouterPhoto(d);
        if (!r.ok) problemes.push(`${fichiers[i].name} : ${r.message}`);
      } catch {
        problemes.push(`${fichiers[i].name} : envoi impossible.`);
      }
    }
    setAvancement(null);
    setErreurs(problemes);
    router.refresh();
  }

  return (
    <div className="grid gap-2">
      <label className={`bouton-secondaire min-h-12 justify-self-start rounded-full px-5 font-bold ${avancement ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={envoyer} disabled={Boolean(avancement)} />
        {avancement ? `Envoi ${avancement.fait + 1} sur ${avancement.total}…` : "Ajouter des photos"}
      </label>
      {avancement && (
        <div className="h-1.5 overflow-hidden rounded-full bg-trait" role="progressbar" aria-valuemin={0} aria-valuemax={avancement.total} aria-valuenow={avancement.fait}>
          <div className="h-full rounded-full bg-laterite transition-[width]" style={{ width: `${(avancement.fait / avancement.total) * 100}%` }} />
        </div>
      )}
      {erreurs.length > 0 && (
        <ul role="alert" className="text-sm text-danger">
          {erreurs.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
