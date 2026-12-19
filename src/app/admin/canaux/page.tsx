import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { Suspense } from "react";
import { Chargement } from "@/components/chargement";
import { Carte } from "@/components/ui";
import { deposer, emailActif, traiterFile } from "@/lib/canaux/envoi";
import { tacheQuotidienne } from "@/lib/canaux/quotidien";
import { db } from "@/lib/db";
import { exigerRole } from "@/lib/session";
import { origineSite } from "@/lib/site";
import { BoutonAction } from "./bouton";

export const metadata: Metadata = { title: "Canaux · Admin" };

const moment = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Lome" });
const STATUTS: Record<string, string> = { en_attente: "En attente", envoi: "En cours", envoye: "Envoyé", echec: "Échec" };

async function lancerTache() {
  "use server";
  await exigerRole("admin_ift");
  await tacheQuotidienne();
  revalidatePath("/admin/canaux");
}

async function emailTest() {
  "use server";
  const { user } = await exigerRole("admin_ift");
  await deposer([
    {
      cle: `test:${user.id}:${Date.now()}`,
      destinataire: user.email,
      contenu: {
        sujet: "Agora Tech : email de test",
        titre: "Les emails fonctionnent",
        paragraphes: [`Bonjour ${user.name.split(" ")[0]},`, "Si tu lis ce message, l'envoi des emails d'Agora Tech est bien configuré."],
        bouton: { texte: "Ouvrir Agora Tech", url: origineSite() },
      },
    },
  ]);
  await traiterFile();
  revalidatePath("/admin/canaux");
}

async function relancerEchecs() {
  "use server";
  await exigerRole("admin_ift");
  // Les envois directs (liens personnels) ne sont pas conservés : ils ne peuvent pas être relancés.
  await db.fileMessage.updateMany({ where: { statut: "echec", canal: "email" }, data: { statut: "en_attente", tentatives: 0 } });
  await traiterFile();
  revalidatePath("/admin/canaux");
}

export default function PageCanaux() {
  return (
    <>
      <p className="etiquette">Animation</p>
      <h1 className="titre mt-1 text-3xl">
        <em>Canaux</em> d&apos;envoi
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-encre-2">
        Les emails partent d&apos;un compte Gmail (500 par jour au plus). Chaque jour à 8 h : demandes de confirmation à J-2, places non
        confirmées libérées et rappels la veille, remerciements le lendemain, alertes de conventions, brouillon de la lettre le lundi.
        WhatsApp arrivera plus tard.
      </p>
      <Suspense fallback={<div className="mt-6"><Chargement /></div>}>
        <Contenu />
      </Suspense>
    </>
  );
}

async function Contenu() {
  await exigerRole("admin_ift");
  const [groupes, echecsRelancables, derniers] = await Promise.all([
    db.fileMessage.groupBy({ by: ["statut"], _count: { _all: true } }),
    // Les envois directs (liens personnels) ne sont pas conservés : seuls les échecs de la file se relancent.
    db.fileMessage.count({ where: { statut: "echec", canal: "email" } }),
    db.fileMessage.findMany({ orderBy: { createdAt: "desc" }, take: 30, select: { id: true, sujet: true, destinataire: true, statut: true, erreur: true, createdAt: true, envoyeLe: true } }),
  ]);
  const compte = (s: string) => groupes.find((g) => g.statut === s)?._count._all ?? 0;

  return (
    <>
      <Carte className="mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="etiquette">Email</span>
          <b className={`mt-1 block ${emailActif ? "" : "text-danger"}`}>{emailActif ? "Configuré (Gmail)" : "Non configuré : les messages attendent dans la file"}</b>
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={emailTest}>
            <BoutonAction libelle="M'envoyer un email de test" enCours="Envoi…" secondaire />
          </form>
          <form action={lancerTache}>
            <BoutonAction libelle="Lancer la tâche du jour" enCours="En cours…" />
          </form>
        </div>
      </Carte>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["en_attente", "envoye", "echec"] as const).map((s) => (
          <Carte key={s} className="p-4">
            <b className="block font-titre text-3xl font-extrabold">{compte(s)}</b>
            <span className="text-sm text-encre-2">{STATUTS[s]}</span>
          </Carte>
        ))}
        {echecsRelancables > 0 && (
          <Carte className="flex items-center p-4">
            <form action={relancerEchecs}>
              <BoutonAction libelle="Relancer les échecs" enCours="Relance…" secondaire />
            </form>
          </Carte>
        )}
      </div>

      <Carte className="mt-6 overflow-x-auto">
        <h2 className="titre px-5 pt-5 pb-2 text-lg">Derniers messages</h2>
        {derniers.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-encre-2">Aucun message pour l&apos;instant.</p>
        ) : (
          <table className="w-full min-w-[640px] text-sm">
            <tbody>
              {derniers.map((m) => (
                <tr key={m.id} className="border-t border-trait align-top">
                  <td className="px-5 py-2.5">
                    <b className="block">{m.sujet}</b>
                    <span className="text-encre-2">{m.destinataire}</span>
                    {m.erreur && <span className="block text-sm text-danger">{m.erreur}</span>}
                  </td>
                  <td className="px-5 py-2.5 font-mono text-xs">{STATUTS[m.statut] ?? m.statut}</td>
                  <td className="px-5 py-2.5 text-right font-mono text-xs">{moment.format(m.envoyeLe ?? m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Carte>
    </>
  );
}
