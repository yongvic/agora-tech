import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { jourCourt, maintenantMs } from "@/lib/evenements";
import { chargerEspace, demandesDe, evenementsDe } from "../donnees";
import { AucuneCommunaute, BilanAFaire, BoutonReserver, CarteDemande, CarteEvenement, CheckinProche, Filtres, Vide } from "../elements";

export const metadata: Metadata = { title: "Événements · Ma communauté" };

// Événements de la communauté : à venir (avec les demandes en examen), bilans à faire, passés.
export default function PageEvenements({ searchParams }: PageProps<"/communaute/evenements">) {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/communaute/evenements">, "searchParams">) {
  const { user, role, active } = await chargerEspace();
  const titre = <>Événements</>;
  if (!active) {
    return (
      <CoquilleEspace user={user} role={role} titre={titre}>
        <AucuneCommunaute />
      </CoquilleEspace>
    );
  }
  const maintenant = maintenantMs();
  const [{ enCoursOuProche, aVenir, bilansAFaire, passes }, { enExamen }, sp] = await Promise.all([
    evenementsDe(active.id, maintenant),
    demandesDe(active.id, maintenant),
    searchParams,
  ]);
  const vue = sp.vue === "bilans" || sp.vue === "passes" ? sp.vue : "avenir";
  const numeroWhatsapp = process.env.WHATSAPP_NUMERO?.trim();
  const validee = active.statut === "validee";

  return (
    <CoquilleEspace user={user} role={role} communaute titre={titre} actions={validee ? <BoutonReserver /> : undefined}>
      <Filtres
        label="Afficher"
        actif={vue}
        filtres={[
          { cle: "avenir", libelle: "À venir", n: enCoursOuProche.length + aVenir.length + enExamen.length, href: "/communaute/evenements" },
          { cle: "bilans", libelle: "Bilans à faire", n: bilansAFaire.length, href: "/communaute/evenements?vue=bilans" },
          { cle: "passes", libelle: "Passés (30 jours)", n: passes.length, href: "/communaute/evenements?vue=passes" },
        ]}
      />

      {vue === "avenir" && (
        <>
          {enCoursOuProche.map((e) => <CheckinProche key={e.slug} e={e} maintenant={maintenant} />)}
          {aVenir.length === 0 && enExamen.length === 0 && enCoursOuProche.length === 0 ? (
            <Vide>
              Aucun événement prévu. Chaque événement commence par une réservation de salle : l&apos;IFT la valide, puis l&apos;événement est
              publié dans l&apos;agenda.
            </Vide>
          ) : (
            <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {aVenir.map((e) => (
                <li key={e.slug}>
                  <CarteEvenement e={e} maintenant={maintenant} />
                </li>
              ))}
              {enExamen.map((d) => (
                <li key={d.id}>
                  <CarteDemande d={d} texte="L'IFT examine la salle demandée." />
                </li>
              ))}
            </ul>
          )}
          {validee && (
            <details className="rounded-carte bg-surface p-4 text-sm shadow-carte">
              <summary className="min-h-11 cursor-pointer content-center font-bold">Réserver aussi par WhatsApp</summary>
              <p className="mt-1 text-encre-2">
                Écris au numéro Agora Tech{numeroWhatsapp ? <span className="font-mono"> ({numeroWhatsapp})</span> : null} depuis le téléphone
                enregistré dans{" "}
                <Link href="/mon-espace/passeport" className="font-bold text-lien">
                  ton passeport
                </Link>
                . On te demande le nom de la communauté et l&apos;email du compte avant d&apos;enregistrer la demande.
              </p>
            </details>
          )}
        </>
      )}

      {vue === "bilans" &&
        (bilansAFaire.length === 0 ? (
          <Vide>Tous les bilans sont faits. Après chaque événement, un bilan (compte rendu et photos) est demandé ici.</Vide>
        ) : (
          bilansAFaire.map((e) => <BilanAFaire key={e.slug} e={e} />)
        ))}

      {vue === "passes" &&
        (passes.length === 0 ? (
          <Vide>Aucun événement terminé avec bilan ces 30 derniers jours.</Vide>
        ) : (
          <ul className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {passes.map((e) => (
              <li key={e.slug}>
                <Link href={`/communaute/apres/${e.slug}`} className="grid gap-1 rounded-carte bg-surface p-4 shadow-carte hover:ring-2 hover:ring-laterite/40">
                  <span className="etiquette">{jourCourt(e.debut)} · bilan fait</span>
                  <b className="text-[15px] leading-tight">{e.titre}</b>
                  <span className="text-sm text-encre-2">Revoir le bilan et les photos</span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </CoquilleEspace>
  );
}
