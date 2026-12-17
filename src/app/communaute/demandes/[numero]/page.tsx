import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { BadgeDemande, EtapesDemande } from "@/components/demandes";
import { Carte, Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { FORMATS, heure, jourLong, maintenantMs, numeroDemande, plage, versDateLocale } from "@/lib/evenements";
import { THEMES } from "@/lib/communautes";
import { GestionEvenement } from "@/components/gestion-evenement";
import { Traduction } from "@/components/traduction";
import { iaActive } from "@/lib/ia/gemini";
import { exigerRole } from "@/lib/session";
import { accepterContreProposition, annulerDemande } from "../actions";
import { AnnulationResponsable } from "./annulation";
import { BoutonAttente } from "@/components/bouton-attente";

export const metadata: Metadata = { title: "Suivi de la demande" };

// R-03 Suivi d'une demande de salle.
export default function SuiviDemande({ params }: PageProps<"/communaute/demandes/[numero]">) {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-6 sm:px-8">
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

async function Contenu({ params }: Pick<PageProps<"/communaute/demandes/[numero]">, "params">) {
  const { user, role } = await exigerRole("responsable", "admin_ift");
  const numero = Number((await params).numero);
  if (!Number.isInteger(numero)) notFound();
  const d = await db.demandeSalle.findFirst({
    where: role === "admin_ift" ? { numero } : { numero, communaute: { responsables: { some: { userId: user.id } } } },
    include: {
      salle: { select: { nom: true, capacite: true } },
      communaute: { select: { nom: true } },
      evenement: { select: { slug: true, id: true, titre: true, description: true, titreEn: true, descriptionEn: true, format: true, themes: true, capacite: true, affiche: true, debut: true, fin: true, _count: { select: { inscriptions: { where: { statut: "inscrit" } } } } } },
    },
  });
  if (!d) notFound();

  return (
    <>
      <p className="etiquette mt-8">Demande de salle · {d.communaute.nom}</p>
      <Carte className="mt-3 p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-xs font-semibold">{numeroDemande(d.numero)}</span>
          <BadgeDemande statut={d.statut} />
        </div>
        <h1 className="titre mt-3 text-2xl">{d.titre}</h1>
        <p className="etiquette mt-1.5">
          {jourLong(d.debut)} · {plage(d.debut, d.fin)} · {d.salle.nom}
          {d.montageDebut ? ` · montage dès ${heure(d.montageDebut)}` : ""}
        </p>
        {d.statut !== "refusee" && d.statut !== "annulee" && <EtapesDemande statut={d.statut} />}

        {d.statut === "en_attente" && (
          <p className="mt-5 rounded-xl bg-laterite-doux px-3.5 py-2.5 text-sm">L&apos;IFT examine ta demande. Tu verras sa réponse ici.</p>
        )}
        {d.motif && d.statut !== "validee" && (
          <p className="mt-5 rounded-xl bg-alerte-doux px-3.5 py-2.5 text-sm">
            <b>Message de l&apos;IFT :</b> {d.motif}
          </p>
        )}
        {d.statut === "contre_proposition" && d.contreDebut && d.contreFin && (
          <div className="mt-5 grid gap-3 rounded-2xl border-[1.5px] border-laterite p-4">
            <p className="text-sm">
              L&apos;IFT te propose un autre créneau : <b>{jourLong(d.contreDebut)}, {plage(d.contreDebut, d.contreFin)}</b>.
            </p>
            <div className="flex flex-wrap gap-2">
              <form action={accepterContreProposition}>
                <input type="hidden" name="numero" value={d.numero} />
                <BoutonAttente enCours="Publication…" className="min-h-11 rounded-full bg-laterite px-5 text-sm font-bold text-white">
                  Accepter ce créneau
                </BoutonAttente>
              </form>
              <details>
                <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-[1.5px] border-trait px-5 text-sm font-bold">Refuser et annuler la demande</summary>
                <form action={annulerDemande} className="mt-2">
                  <input type="hidden" name="numero" value={d.numero} />
                  <BoutonAttente enCours="Annulation…" className="min-h-11 rounded-full bg-danger px-5 text-sm font-bold text-white">
                    Oui, annuler la demande
                  </BoutonAttente>
                </form>
              </details>
            </div>
          </div>
        )}
        {d.statut === "validee" && d.evenement && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ift-doux p-4">
            <p className="text-sm">
              Salle réservée, événement publié. <b>{d.evenement._count.inscriptions}</b> inscrit
              {d.evenement._count.inscriptions > 1 ? "s" : ""} sur {d.capacite}.
            </p>
            <span className="flex flex-wrap gap-2">
              <Link href={`/communaute/checkin/${d.evenement.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-bloc px-5 text-sm font-bold text-sur-bloc">
                Ouvrir le check-in
              </Link>
              <Link href={`/communaute/apres/${d.evenement.slug}`} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait px-5 text-sm font-bold">
                Après l&apos;événement
              </Link>
              <Link href={`/evenements/${d.evenement.slug}`} className="inline-flex min-h-11 items-center rounded-full bg-laterite px-5 text-sm font-bold text-white">
                Voir la page de l&apos;événement
              </Link>
            </span>
          </div>
        )}
        {d.statut === "validee" && d.evenement && (
          <div className="mt-4">
            <Traduction cible="evenement" id={d.evenement.id} titreEn={d.evenement.titreEn} texteEn={d.evenement.descriptionEn} avecTitre ia={iaActive} />
          </div>
        )}
        {d.statut === "validee" && d.evenement &&
          (d.evenement.debut.getTime() > maintenantMs() ? (
            <>
              <GestionEvenement
                evenement={{ ...d.evenement, debut: versDateLocale(d.evenement.debut), fin: versDateLocale(d.evenement.fin) }}
                admin={role === "admin_ift"}
                formats={FORMATS}
                themes={THEMES}
              />
              <AnnulationResponsable numero={d.numero} />
            </>
          ) : (
            <p className="mt-3 text-xs text-encre-2">L&apos;événement a commencé : pour l&apos;annuler, contacte l&apos;IFT.</p>
          ))}
      </Carte>

      <Carte className="mt-4 p-5">
        <h2 className="titre text-lg">Détails envoyés</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[120px_1fr]">
          <dt className="etiquette pt-0.5">Format</dt>
          <dd>{d.format} · {d.themes.join(", ")}</dd>
          <dt className="etiquette pt-0.5">Places</dt>
          <dd>{d.capacite} (salle : {d.salle.capacite})</dd>
          <dt className="etiquette pt-0.5">Affiche</dt>
          <dd>
            {d.affiche ? (
              <a href={d.affiche} target="_blank" rel="noopener" className="inline-block" aria-label="Voir l'affiche en grand (nouvel onglet)">
                {/* eslint-disable-next-line @next/next/no-img-element -- affiche déjà compressée à l'envoi */}
                <img src={d.affiche} alt={`Affiche : ${d.titre}`} className="aspect-[4/5] w-28 rounded-xl border border-trait object-cover" />
              </a>
            ) : (
              <span className="text-encre-2">Pas d&apos;affiche : un visuel est généré.</span>
            )}
          </dd>
          <dt className="etiquette pt-0.5">Description</dt>
          <dd className="whitespace-pre-line">{d.description}</dd>
          {d.besoins && (
            <>
              <dt className="etiquette pt-0.5">Besoins</dt>
              <dd className="whitespace-pre-line">{d.besoins}</dd>
            </>
          )}
        </dl>
        {d.statut === "en_attente" && (
          <details className="mt-4">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-bold text-danger">Annuler la demande</summary>
            <form action={annulerDemande} className="mt-2">
              <input type="hidden" name="numero" value={d.numero} />
              <p className="text-sm text-encre-2">La demande sera retirée ; il faudra en déposer une nouvelle.</p>
              <BoutonAttente enCours="Annulation…" className="mt-2 min-h-11 rounded-full bg-danger px-5 text-sm font-bold text-white">
                Oui, annuler la demande
              </BoutonAttente>
            </form>
          </details>
        )}
      </Carte>
    </>
  );
}
