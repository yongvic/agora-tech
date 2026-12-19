import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BoutonAttente } from "@/components/bouton-attente";
import { Chargement } from "@/components/chargement";
import { CoquilleEspace } from "@/components/espace";
import { QUESTION_MAX, QUESTIONS_MAX, questionsAdhesion, reponsesAdhesion } from "@/lib/adhesions";
import { db } from "@/lib/db";
import { ACCENTS_IFT } from "@/lib/identite-communaute";
import { chargerEspace } from "../donnees";
import { AucuneCommunaute, Filtres, Vide } from "../elements";
import { deciderMembres, reglerAdhesion } from "../membres-actions";
import { ActionsGroupees } from "./selection";

export const metadata: Metadata = { title: "Membres · Ma communauté" };

const STATUTS = { en_attente: "En attente", membre: "Membres", refusee: "Refusées" } as const;
type Statut = keyof typeof STATUTS;

// Emails masqués par défaut (décision du 19/12, docs/refonte-ux/04-decisions.md D13) : la liste s'ouvre aussi sur
// un téléphone prêté à la porte ou sur un écran partagé. Masqués côté serveur : l'adresse n'arrive même pas dans
// la page tant que personne ne la demande. La première lettre et le domaine suffisent à distinguer deux homonymes.
function masquerEmail(email: string) {
  const [local, domaine] = email.split("@");
  if (!domaine) return "•••";
  return `${local.length > 1 ? local[0] : ""}•••@${domaine}`;
}

// Membres de la communauté (refonte du 18/12) : filtres par statut, actions groupées sur les demandes
// en attente, réglages de l'adhésion repliés en haut.
export default function PageMembres({ searchParams }: PageProps<"/communaute/membres">) {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-6"><Chargement /></div>}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/communaute/membres">, "searchParams">) {
  const { user, role, active } = await chargerEspace();
  const titre = <>Les <em>membres</em></>;
  if (!active) {
    return (
      <CoquilleEspace user={user} role={role} titre={titre}>
        <AucuneCommunaute />
      </CoquilleEspace>
    );
  }
  if (active.statut !== "validee") {
    return (
      <CoquilleEspace user={user} role={role} communaute titre={titre}>
        <Vide>Les adhésions s&apos;ouvrent quand l&apos;IFT a validé la communauté.</Vide>
      </CoquilleEspace>
    );
  }
  const [c, membres, sp] = await Promise.all([
    db.communaute.findUniqueOrThrow({ where: { id: active.id }, select: { modeAdhesion: true, questionsAdhesion: true, couleurAccent: true, frequence: true } }),
    db.membreCommunaute.findMany({
      where: { communauteId: active.id },
      orderBy: { demandeLe: "desc" },
      select: { userId: true, statut: true, reponses: true, user: { select: { name: true, email: true } } },
    }),
    searchParams,
  ]);
  const nombre = (s: Statut) => membres.filter((m) => m.statut === s).length;
  const demande = typeof sp.statut === "string" && sp.statut in STATUTS ? (sp.statut as Statut) : null;
  const statut: Statut = demande ?? (nombre("en_attente") > 0 ? "en_attente" : "membre");
  const affiches = membres.filter((m) => m.statut === statut);
  const emailsVisibles = sp.emails === "1";
  const adresse = (s: Statut, emails: boolean) => `/communaute/membres?statut=${s}${emails ? "&emails=1" : ""}`;
  const questions = questionsAdhesion(c.questionsAdhesion);
  const champ = "min-h-11 w-full rounded-lg border border-encre-2 bg-fond px-3";
  const bouton = "min-h-11 rounded-full bg-laterite px-4 text-sm font-bold text-white";
  const secondaire = "min-h-11 rounded-full border-[1.5px] border-encre-2 px-4 text-sm font-bold";

  return (
    <CoquilleEspace
      user={user}
      role={role}
      communaute
      titre={titre}
      sousTitre={`${nombre("membre")} membre${nombre("membre") > 1 ? "s" : ""} · adhésion ${c.modeAdhesion === "libre" ? "libre" : "après validation"}`}
      actions={
        <a href={`/communaute/membres/${active.id}.csv`} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-trait bg-surface px-4 text-sm font-bold">
          Exporter en CSV
        </a>
      }
    >
      <details className="rounded-carte bg-surface p-4 shadow-carte">
        <summary className="min-h-11 cursor-pointer content-center font-bold">Réglages de l&apos;adhésion</summary>
        <form action={reglerAdhesion} className="mt-3 grid gap-4">
          <input type="hidden" name="communauteId" value={active.id} />
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-sm font-semibold">
              Adhésion
              <select name="mode" defaultValue={c.modeAdhesion} className={champ}>
                <option value="libre">Libre</option>
                <option value="validation">Après validation</option>
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Accent de la fiche
              <select name="accent" defaultValue={ACCENTS_IFT.find((a) => a === c.couleurAccent) ?? ""} className={champ}>
                <option value="">Par défaut</option>
                {ACCENTS_IFT.map((a, i) => (
                  <option key={a} value={a}>
                    {["Bleu IFT", "Ciel", "Rouge", "Jaune"][i]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              Rythme des rencontres
              <input name="frequence" maxLength={100} defaultValue={c.frequence ?? ""} className={champ} />
            </label>
          </div>
          <fieldset className="grid gap-2">
            <legend className="font-bold">Questions facultatives</legend>
            <p className="text-sm text-encre-2">Laisse les champs vides si tu n’as pas de question. Ne demande pas de données sensibles.</p>
            <div className="grid gap-3 lg:grid-cols-3">
              {Array.from({ length: QUESTIONS_MAX }, (_, i) => (
                <label key={i} className="grid gap-1 text-sm font-semibold">
                  Question {i + 1}
                  <input name={`question-${i}`} maxLength={QUESTION_MAX} defaultValue={questions[i] ?? ""} className={champ} />
                </label>
              ))}
            </div>
          </fieldset>
          <BoutonAttente enCours="Enregistrement…" className={`justify-self-start ${bouton}`}>
            Enregistrer les réglages
          </BoutonAttente>
        </form>
      </details>

      <Filtres
        label="Afficher"
        actif={statut}
        filtres={(Object.keys(STATUTS) as Statut[]).map((s) => ({ cle: s, libelle: STATUTS[s], n: nombre(s), href: adresse(s, emailsVisibles) }))}
      />
      {affiches.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-encre-2">
          {emailsVisibles ? "Emails affichés en entier." : "Emails masqués pour qui regarde l'écran."}
          <Link href={adresse(statut, !emailsVisibles)} scroll={false} replace className="inline-flex min-h-11 items-center font-bold text-lien underline underline-offset-4">
            {emailsVisibles ? "Masquer les emails" : "Afficher les emails"}
          </Link>
        </p>
      )}

      {affiches.length === 0 ? (
        <Vide>
          {statut === "en_attente" ? "Aucune demande en attente." : statut === "membre" ? "Aucun membre pour le moment." : "Aucune demande refusée."}
        </Vide>
      ) : (
        <form id="form-membres" action={deciderMembres} className="grid gap-2">
          <input type="hidden" name="communauteId" value={active.id} />
          {statut === "en_attente" && <ActionsGroupees formId="form-membres" />}
          <ul className="grid gap-2 lg:grid-cols-2">
            {affiches.map((m) => {
              const reponses = reponsesAdhesion(m.reponses);
              return (
                <li key={m.userId} className="flex min-w-0 gap-3 rounded-carte bg-surface p-4 shadow-carte">
                  {statut === "en_attente" && (
                    <input
                      type="checkbox"
                      name="userId"
                      value={m.userId}
                      aria-label={`Cocher ${m.user.name}`}
                      className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-laterite)]"
                    />
                  )}
                  <div className="grid min-w-0 flex-1 gap-2">
                    <div className="break-all">
                      <b>{m.user.name}</b>
                      <p className="text-sm text-encre-2">{emailsVisibles ? m.user.email : masquerEmail(m.user.email)}</p>
                    </div>
                    {reponses.length > 0 && (
                      <details>
                        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-lien">Réponses facultatives</summary>
                        <dl className="grid gap-2 break-words text-sm">
                          {reponses.map(({ question, reponse }, i) => (
                            <div key={i}>
                              <dt className="font-bold">{question}</dt>
                              <dd className="whitespace-pre-wrap">{reponse}</dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                    )}
                    {statut === "en_attente" && (
                      <div className="flex flex-wrap gap-2">
                        <BoutonAttente name="cible" value={`${m.userId}|membre`} className={bouton}>
                          Accepter
                        </BoutonAttente>
                        <BoutonAttente name="cible" value={`${m.userId}|refusee`} className={secondaire}>
                          Refuser
                        </BoutonAttente>
                      </div>
                    )}
                    {statut === "membre" && (
                      <details>
                        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-encre-2 px-4 text-sm font-bold">Retirer le membre</summary>
                        <div className="mt-2">
                          <BoutonAttente name="cible" value={`${m.userId}|retirer`} enCours="Retrait…" className="min-h-11 rounded-full bg-danger px-4 text-sm font-bold text-white">
                            Oui, retirer {m.user.name}
                          </BoutonAttente>
                        </div>
                      </details>
                    )}
                    {statut === "refusee" && (
                      <BoutonAttente name="cible" value={`${m.userId}|retirer`} className={`justify-self-start ${secondaire}`}>
                        Effacer la demande
                      </BoutonAttente>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </form>
      )}
    </CoquilleEspace>
  );
}
