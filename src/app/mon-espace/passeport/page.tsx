import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte, LogoAgora } from "@/components/ui";
import { NavigationMobile } from "@/components/entete-public";
import { db } from "@/lib/db";
import { heure, jourCourt } from "@/lib/evenements";
import { assurerPasseport, GENRES, numeroPasseport, qrSvg, STATUTS, TRANCHES_AGE } from "@/lib/passeports";
import { exigerRole } from "@/lib/session";
import { changerLettre, nouveauQr } from "./actions";
import { FormulaireProfil } from "./formulaire-profil";
import { FormulaireCoordonnees, SuppressionCompte } from "./compte";
import { MiseEnCacheHorsLigne } from "@/components/service-worker";
import { BoutonAttente } from "@/components/bouton-attente";

export const metadata: Metadata = { title: "Mon passeport" };

const moisAnnee = new Intl.DateTimeFormat("fr-FR", { month: "2-digit", year: "numeric", timeZone: "Africa/Lome" });

// U-02 Mon passeport (maquette lot 1 v3) : billet avec QR, puis profil.
export default function PagePasseport() {
  return (
    <div className="min-h-screen bg-bloc bg-[radial-gradient(320px_240px_at_85%_5%,rgb(3_152_217/.35),transparent_70%)] px-5 py-6 text-white">
      <div className="mx-auto flex max-w-md items-center justify-between">
        <Link href="/mon-espace" className="inline-flex min-h-11 items-center text-sm font-bold text-laterite-vif">← Mes événements</Link>
        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white/70">Mon passeport</span>
      </div>
      <Suspense fallback={<div className="mx-auto mt-6 max-w-md"><Chargement lignes={2} /></div>}>
        <Contenu />
      </Suspense>
      <Suspense fallback={null}>
        <NavigationMobile />
      </Suspense>
    </div>
  );
}

async function Contenu() {
  const { user } = await exigerRole("participant", "responsable", "partenaire", "admin_ift");
  const passeport = await assurerPasseport(user.id);
  await io();
  const [svg, presences, prochaine, abonnement] = await Promise.all([
    qrSvg(passeport.qrToken),
    db.presence.count({ where: { userId: user.id } }),
    db.inscription.findFirst({
      where: { userId: user.id, statut: "inscrit", evenement: { statut: "publie", fin: { gte: new Date() } } },
      orderBy: { evenement: { debut: "asc" } },
      select: { evenement: { select: { titre: true, debut: true, salle: { select: { nom: true } } } } },
    }),
    db.user.findUnique({ where: { id: user.id }, select: { lettreInfo: true, telephone: true, emailVerified: true } }),
  ]);
  const coordonnees = abonnement;
  const profilComplet = Boolean(passeport.genre && passeport.trancheAge && passeport.statut);

  return (
    <div className="mx-auto mt-5 grid max-w-md gap-5">
      <MiseEnCacheHorsLigne />
      <div className="relative overflow-hidden rounded-[26px] bg-white text-[#161519] shadow-[0_30px_60px_rgb(0_0_0/.35)]">
        <div aria-hidden className="h-[5px] bg-gradient-to-r from-action via-ciel to-ift" />
        <div className="flex items-center justify-between px-6 pt-5">
          <span role="img" aria-label="Agora Tech">
            <LogoAgora className="h-9" />
          </span>
          <span className="font-mono text-xs text-[#626262]">{numeroPasseport(passeport.id)}</span>
        </div>
        <h1 className="px-6 pt-3 font-titre text-3xl leading-none font-extrabold uppercase">{user.name}</h1>
        <p className="px-6 pt-1.5 pb-4 font-mono text-xs uppercase text-[#626262]">
          Membre depuis {moisAnnee.format(passeport.createdAt)} · {presences} présence{presences > 1 ? "s" : ""}
        </p>
        <div className="relative mx-6 border-t-[1.5px] border-dashed border-[#dfe4ed]">
          <span aria-hidden className="absolute -top-[13px] -left-[37px] h-[26px] w-[26px] rounded-full bg-bloc" />
          <span aria-hidden className="absolute -top-[13px] -right-[37px] h-[26px] w-[26px] rounded-full bg-bloc" />
        </div>
        {/* SVG généré par le serveur à partir du jeton du passeport (aucune donnée saisie par un tiers). */}
        <div className="px-12 pt-5 pb-2 [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label="QR code de ton passeport" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="px-6 pb-5 text-center font-mono text-xs text-[#626262]">À présenter à l&apos;entrée · monte la luminosité</p>
      </div>

      {prochaine && (
        <div className="rounded-[20px] border border-white/15 bg-white/5 p-4">
          <p className="font-mono text-xs font-semibold uppercase text-laterite-vif">Prochain événement</p>
          <b className="mt-1 block font-titre text-lg leading-tight font-bold uppercase">{prochaine.evenement.titre}</b>
          <p className="mt-1 font-mono text-xs uppercase text-white/70">
            {jourCourt(prochaine.evenement.debut)} · {heure(prochaine.evenement.debut)} · {prochaine.evenement.salle?.nom ?? "IFT"}
          </p>
        </div>
      )}

      <Carte className="p-5 text-encre">
        <h2 className="titre text-xl">
          Mon <em>profil</em>
        </h2>
        {!profilComplet && <p className="mt-1 mb-3 text-sm text-encre-2">Trois questions rapides, une seule fois.</p>}
        <div className="mt-3">
          <FormulaireProfil genres={GENRES} tranches={TRANCHES_AGE} statuts={STATUTS} valeurs={passeport} />
        </div>
      </Carte>

      <Carte className="p-5">
        <h2 className="titre text-xl">Lettre d&apos;info</h2>
        <p className="mt-1 text-sm text-encre-2">Chaque semaine, les rendez-vous tech de l&apos;IFT par email. Désinscription en un clic.</p>
        <form action={changerLettre} className="mt-3">
          <input type="hidden" name="lettre" value={abonnement?.lettreInfo ? "non" : "oui"} />
          <BoutonAttente enCours="Enregistrement…" className={`min-h-11 rounded-full px-5 text-sm font-bold ${abonnement?.lettreInfo ? "border-[1.5px] border-trait" : "bg-laterite text-white"}`}>
            {abonnement?.lettreInfo ? "Abonné·e : me désabonner" : "Recevoir la lettre d'info"}
          </BoutonAttente>
        </form>
        {abonnement?.lettreInfo && !abonnement.emailVerified ? (
          <p className="mt-2 text-sm text-encre-2">Elle partira dès que ton adresse email sera confirmée (lien reçu à l&apos;inscription).</p>
        ) : null}
      </Carte>

      <Carte className="p-5 text-encre">
        <h2 className="titre text-xl">
          Mes <em>coordonnées</em>
        </h2>
        <div className="mt-3">
          <FormulaireCoordonnees nom={user.name} telephone={coordonnees?.telephone ?? ""} email={user.email} />
        </div>
        <div className="mt-5 border-t border-trait pt-4">
          <SuppressionCompte />
        </div>
      </Carte>

      <details className="text-center">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-encre-2 underline-offset-4 hover:underline">
          Mon QR a circulé (capture d&apos;écran partagée) : en générer un nouveau
        </summary>
        <form action={nouveauQr} className="mt-2 grid justify-items-center gap-2">
          <p className="text-sm text-encre-2">L&apos;ancien QR ne fonctionnera plus, y compris s&apos;il est enregistré sur un téléphone d&apos;organisateur.</p>
          <BoutonAttente enCours="Génération…" className="min-h-11 rounded-full bg-laterite px-5 text-sm font-bold text-white">Oui, générer un nouveau QR</BoutonAttente>
        </form>
      </details>
    </div>
  );
}
