import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte, Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { PHOTOS_MAX, TYPES_MEDIA } from "@/lib/apres";
import { jourLong, maintenantMs } from "@/lib/evenements";
import { exigerRole } from "@/lib/session";
import { decrirePhotoManuel, publierPhotoEnGalerie, supprimerMedia, supprimerPhoto } from "../actions";
import { Traduction } from "@/components/traduction";
import { EnvoiPhotos, FormulaireBilan, FormulaireCompteRendu, FormulaireEmargement, FormulaireMedia } from "../formulaires";
import { stockageActif } from "@/lib/fichiers";
import { iaActive } from "@/lib/ia/gemini";
import { DELAI_EMARGEMENT_JOURS, emargementOuvert } from "@/lib/emargement";

export const metadata: Metadata = { title: "Après l'événement" };

// R-06 Après l'événement : bilan (privé), compte rendu (public), médias, avis reçus.
export default function PageApres({ params }: PageProps<"/communaute/apres/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-6 sm:px-8">
      <div className="flex items-center justify-between">
        <Logo />
        <Link href="/communaute" className="text-sm font-bold text-lien">← Ma communauté</Link>
      </div>
      <Suspense fallback={<div className="mt-8"><Chargement /></div>}>
        <Contenu params={params} />
      </Suspense>
    </div>
  );
}

async function Contenu({ params }: Pick<PageProps<"/communaute/apres/[slug]">, "params">) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const slug = (await params).slug;
  const e = await db.evenement.findFirst({
    where: role === "admin_ift" ? { slug } : { slug, communaute: { responsables: { some: { userId: user.id } } } },
    select: {
      id: true,
      slug: true,
      titre: true,
      debut: true,
      fin: true,
      bilan: true,
      compteRendu: true,
      medias: { orderBy: { ajouteLe: "asc" } },
      photos: { orderBy: [{ ordre: "asc" }, { ajouteLe: "asc" }], select: { id: true, url: true, description: true, consentementGalerie: true } },
      avis: { orderBy: { createdAt: "desc" }, select: { id: true, note: true, retourPrive: true, masque: true } },
      _count: { select: { presences: true, inscriptions: { where: { statut: "inscrit" } } } },
    },
  });
  if (!e) notFound();
  if (e.debut.getTime() > maintenantMs()) {
    return <p className="mt-8 rounded-carte bg-surface p-5 shadow-carte">Cette page s&apos;ouvre au début de l&apos;événement.</p>;
  }
  const notes = e.avis.filter((a) => !a.masque).map((a) => a.note);
  const moyenne = notes.length ? Math.round((notes.reduce((x, y) => x + y, 0) / notes.length) * 10) / 10 : null;
  const retours = e.avis.filter((a) => a.retourPrive);

  return (
    <>
      <p className="etiquette mt-8 first-letter:uppercase">{jourLong(e.debut)}</p>
      <h1 className="titre mt-1 text-3xl">
        Après <em>{e.titre}</em>
      </h1>
      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          [e._count.presences, "présents"],
          [e._count.inscriptions, "inscrits"],
          [moyenne ?? "-", `note (${notes.length} avis)`],
        ].map(([valeur, libelle]) => (
          <Carte key={String(libelle)} className="p-4">
            <b className="block font-titre text-3xl font-extrabold">{valeur}</b>
            <span className="text-xs font-semibold text-encre-2">{libelle}</span>
          </Carte>
        ))}
      </div>
      <p className="mt-3 text-sm text-encre-2">
        Les personnes présentes peuvent donner leur avis pendant 30 jours et télécharger leur attestation depuis leur espace.{" "}
        <Link href={`/evenements/${e.slug}`} className="font-bold text-lien">Voir la page publique →</Link>
      </p>

      {iaActive && emargementOuvert(e, maintenantMs()) && (
        <Carte className="mt-6 p-5">
          <h2 className="titre text-xl">
            Feuille d&apos;<em>émargement</em> <span className="etiquette align-middle">papier, lue par l&apos;IA</span>
          </h2>
          <p className="mt-2 text-sm text-encre-2">
            Des participants ont signé une feuille au lieu de montrer leur QR ? Photographie-la : les inscrits retrouvés sont proposés, tu confirmes. Possible jusqu&apos;à {DELAI_EMARGEMENT_JOURS} jours après l&apos;événement.
          </p>
          <div className="mt-4">
            <FormulaireEmargement evenementId={e.id} />
          </div>
        </Carte>
      )}

      <Carte className="mt-6 p-5">
        <h2 className="titre text-xl">
          1. <em>Bilan</em> <span className="etiquette align-middle">privé : communauté et IFT</span>
        </h2>
        <div className="mt-4">
          <FormulaireBilan evenementId={e.id} valeurs={e.bilan ?? {}} cleBrouillon={`bilan:${e.id}:${user.id}`} />
        </div>
      </Carte>

      <Carte className="mt-4 p-5">
        <h2 className="titre text-xl">
          2. Compte <em>rendu</em>{" "}
          <span className="etiquette align-middle">{e.compteRendu?.publie ? "publié" : e.compteRendu ? "brouillon" : "public une fois publié"}</span>
        </h2>
        <div className="mt-4">
          <FormulaireCompteRendu cleBrouillon={`compte-rendu:${e.id}:${user.id}`} evenementId={e.id} contenu={e.compteRendu?.contenu ?? ""} publie={Boolean(e.compteRendu?.publie)} ia={iaActive} />
        </div>
        {e.compteRendu && (
          <div className="mt-4">
            <Traduction cible="compte_rendu" id={e.id} texteEn={e.compteRendu.contenuEn} ia={iaActive} />
          </div>
        )}
      </Carte>

      <Carte className="mt-4 p-5">
        <h2 className="titre text-xl">
          3. <em>Médias</em>
        </h2>
        {e.medias.length > 0 && (
          <ul className="mt-3 grid gap-2">
            {e.medias.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl border-[1.5px] border-trait p-3">
                <span className="min-w-0">
                  <span className="etiquette">{TYPES_MEDIA[m.type as keyof typeof TYPES_MEDIA] ?? m.type}</span>
                  <a href={m.url} target="_blank" rel="noopener noreferrer" className="block truncate font-semibold text-lien">{m.titre}</a>
                </span>
                <form action={supprimerMedia}>
                  <input type="hidden" name="id" value={m.id} />
                  <button type="submit" className="min-h-11 px-2 text-sm font-bold text-danger">Retirer</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <FormulaireMedia evenementId={e.id} types={TYPES_MEDIA} />
        </div>
        <div className="mt-6 border-t border-trait pt-4">
          <h3 className="font-semibold">
            Photos <span className="etiquette">{e.photos.length} / {PHOTOS_MAX}</span>
          </h3>
          <p className="mt-1 text-sm text-encre-2">
            Hébergées sur le portail et visibles sur la page de l&apos;événement. Choisis des photos où personne n&apos;a demandé à ne pas apparaître.
            {iaActive ? " L'IA rédige une description pour les lecteurs d'écran : tu peux la corriger." : ""}
          </p>
          {e.photos.length > 0 && (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {e.photos.map((p) => (
                <li key={p.id} className="grid grid-cols-[88px_1fr] gap-3 rounded-xl border-[1.5px] border-trait p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniature d'une photo déjà réduite */}
                  <img src={p.url} alt="" className="aspect-square w-[88px] rounded-lg object-cover" loading="lazy" />
                  <div className="grid min-w-0 gap-1.5">
                    <form action={decrirePhotoManuel} className="grid gap-1.5">
                      <input type="hidden" name="id" value={p.id} />
                      <label className="sr-only" htmlFor={`desc-${p.id}`}>Description de la photo</label>
                      <input id={`desc-${p.id}`} name="description" defaultValue={p.description ?? ""} maxLength={200} placeholder={iaActive ? "Description en cours…" : "Décris la photo en une phrase"} className="min-h-11 rounded-lg border-[1.5px] border-trait bg-surface px-2.5 text-sm" />
                      <button type="submit" className="justify-self-start text-xs font-bold text-lien">Enregistrer la description</button>
                    </form>
                    <form key={String(p.consentementGalerie)} action={publierPhotoEnGalerie} className="grid gap-1">
                      <input type="hidden" name="id" value={p.id} />
                      {p.description ? (
                        <>
                          <label className="flex items-start gap-2 text-sm">
                            <input type="checkbox" name="accord" defaultChecked={p.consentementGalerie} className="mt-1 accent-ift" />
                            J’ai l’accord des personnes identifiables pour afficher cette photo dans la galerie de la communauté.
                          </label>
                          <button type="submit" className="min-h-9 justify-self-start text-xs font-bold text-lien">Enregistrer la visibilité</button>
                        </>
                      ) : <p className="text-xs text-encre-2">Ajoute une description avant le partage en galerie.</p>}
                    </form>
                    <form action={supprimerPhoto}>
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className="min-h-11 text-sm font-bold text-danger">Retirer la photo</button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {e.photos.length < PHOTOS_MAX && (
            <div className="mt-3">
              {stockageActif ? <EnvoiPhotos evenementId={e.id} restantes={PHOTOS_MAX - e.photos.length} /> : <p className="text-sm text-encre-2">L&apos;envoi de photos sera disponible quand le stockage de fichiers sera activé.</p>}
            </div>
          )}
        </div>
      </Carte>

      <Carte className="mt-4 p-5">
        <h2 className="titre text-xl">
          4. Retours <em>privés</em>
        </h2>
        {retours.length === 0 ? (
          <p className="mt-2 text-sm text-encre-2">Aucun retour privé pour l&apos;instant. Les participants peuvent en laisser avec leur avis.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {retours.map((a) => (
              <li key={a.id} className="rounded-xl bg-laterite-doux p-3 text-sm">
                <span className="font-mono text-xs font-semibold">{a.note}/5</span> · {a.retourPrive}
              </li>
            ))}
          </ul>
        )}
      </Carte>
    </>
  );
}
