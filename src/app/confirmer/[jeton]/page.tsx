import type { Metadata } from "next";
import { revalidatePath, updateTag } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { EntetePublic, PiedDePage } from "@/components/entete-public";
import { Carte, MessageSucces } from "@/components/ui";
import { lireJeton } from "@/lib/canaux/jetons";
import { notifierPromotion } from "@/lib/canaux/notifications";
import { db } from "@/lib/db";
import { jourLong, maintenantMs, plage, tagEvenement, TAG_EVENEMENTS } from "@/lib/evenements";
import { confirmerVenue, desinscrire } from "@/lib/inscriptions";

export const metadata: Metadata = { title: "Confirmer ma venue", robots: { index: false } };

// Lien reçu à J-2. La page ne change rien à l'ouverture (les antivirus des messageries ouvrent les liens) :
// seule une action explicite confirme ou libère la place.
async function repondre(formData: FormData) {
  "use server";
  const id = lireJeton("confirmer", String(formData.get("jeton") ?? ""));
  if (!id) return;
  const ins = await db.inscription.findUnique({ where: { id }, select: { userId: true, evenementId: true, evenement: { select: { slug: true, debut: true } } } });
  if (!ins || ins.evenement.debut.getTime() < Date.now()) return;
  if (formData.get("choix") === "confirmer") {
    await confirmerVenue(id);
  } else {
    const r = await desinscrire(ins.userId, ins.evenementId);
    if (r.ok && r.promu) await notifierPromotion(r.promu, ins.evenementId);
    updateTag(TAG_EVENEMENTS);
    updateTag(tagEvenement(ins.evenement.slug));
  }
  revalidatePath(`/confirmer/${String(formData.get("jeton"))}`);
}

export default function PageConfirmer(props: PageProps<"/confirmer/[jeton]">) {
  return (
    <>
      <EntetePublic />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 py-12">
        <Suspense fallback={<Chargement />}>
          <Contenu params={props.params} />
        </Suspense>
      </main>
      <PiedDePage />
    </>
  );
}

async function Contenu({ params }: { params: PageProps<"/confirmer/[jeton]">["params"] }) {
  const jeton = (await params).jeton;
  const id = lireJeton("confirmer", jeton);
  const ins = id
    ? await db.inscription.findUnique({
        where: { id },
        select: { statut: true, confirmeLe: true, libereeLe: true, user: { select: { name: true } }, evenement: { select: { titre: true, slug: true, debut: true, fin: true, statut: true } } },
      })
    : null;
  if (!ins) {
    return (
      <Carte className="p-6">
        <h1 className="titre text-3xl">Lien invalide</h1>
        <p className="mt-2 text-sm text-encre-2">Ce lien de confirmation n&apos;est pas valable. Gère tes inscriptions depuis ton espace.</p>
      </Carte>
    );
  }
  const ev = ins.evenement;
  const passe = ev.debut.getTime() < maintenantMs();
  return (
    <>
      <p className="etiquette">Bonjour {ins.user.name.split(" ")[0]}</p>
      <h1 className="titre mt-2 text-4xl">
        Tu viens <em>toujours</em> ?
      </h1>
      <Carte className="mt-6 p-5">
        <Link href={`/evenements/${ev.slug}`} className="font-titre text-2xl font-extrabold uppercase">
          {ev.titre}
        </Link>
        <p className="mt-1 text-sm text-encre-2">
          {jourLong(ev.debut)}, {plage(ev.debut, ev.fin)}
        </p>
      </Carte>
      <div className="mt-6">
        {ev.statut === "annule" ? (
          <p className="text-sm">Cet événement est annulé.</p>
        ) : ins.statut === "inscrit" && ins.confirmeLe ? (
          <MessageSucces>Ta venue est confirmée. À bientôt à l&apos;IFT ! Ton QR code est dans ton passeport.</MessageSucces>
        ) : ins.statut === "annulee" ? (
          <p className="text-sm">{ins.libereeLe ? "Ta place a été libérée faute de confirmation." : "Tu n'es plus inscrit·e à cet événement."}</p>
        ) : passe ? (
          <p className="text-sm">Cet événement a déjà commencé.</p>
        ) : ins.statut === "inscrit" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <form action={repondre}>
              <input type="hidden" name="jeton" value={jeton} />
              <input type="hidden" name="choix" value="confirmer" />
              <button type="submit" className="min-h-12 w-full rounded-full bg-laterite font-bold text-white">
                Je confirme
              </button>
            </form>
            <form action={repondre}>
              <input type="hidden" name="jeton" value={jeton} />
              <input type="hidden" name="choix" value="liberer" />
              <button type="submit" className="min-h-12 w-full rounded-full border-[1.5px] border-encre font-bold">
                Je ne viens plus
              </button>
            </form>
          </div>
        ) : (
          <p className="text-sm">Tu es sur la liste d&apos;attente.</p>
        )}
      </div>
    </>
  );
}
