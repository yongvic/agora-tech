"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { extraireReseaux, schemaCandidature, slugifier, slugLibre } from "@/lib/communautes";
import { synchroniserApres } from "@/lib/notion/sync";
import { notifierCandidature } from "@/lib/canaux/notifications";

export type EtatCandidature = {
  ok?: boolean;
  message?: string;
  erreurs?: Record<string, string>;
  valeurs?: Record<string, string | string[]>;
};

function erreursParChamp(issues: z.core.$ZodIssue[]) {
  const erreurs: Record<string, string> = {};
  for (const issue of issues) {
    const champ = String(issue.path[0] ?? "formulaire");
    erreurs[champ] ??= issue.message;
  }
  return erreurs;
}

// Candidature publique d'une communauté (formulaire de l'accueil, série 5).
// Pas de compte requis : l'IFT valide, puis le responsable gère la vitrine avec un passeport créé au même email.
export async function candidater(_etat: EtatCandidature, formData: FormData): Promise<EtatCandidature> {
  // Champ piège invisible : un humain le laisse vide, un robot le remplit.
  if (String(formData.get("site_internet") ?? "") !== "") {
    return { ok: true };
  }
  const brut = { ...Object.fromEntries(formData), themes: formData.getAll("themes").map(String) };
  const valeurs: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(brut)) {
    if (k !== "consentement" && !k.startsWith("$")) valeurs[k] = Array.isArray(v) ? v : String(v);
  }

  const resultat = schemaCandidature.safeParse(brut);
  if (!resultat.success) {
    return { erreurs: erreursParChamp(resultat.error.issues), valeurs };
  }
  const d = resultat.data;

  // Limite anti-abus : 3 candidatures par contact sur 24 h, et 30 candidatures en tout par heure.
  const ilYa24h = new Date(Date.now() - 24 * 3600_000);
  const ilYa1h = new Date(Date.now() - 3600_000);
  const [parContact, parHeure] = await Promise.all([
    db.communaute.count({ where: { contactEmail: d.contactEmail, candidatureLe: { gte: ilYa24h } } }),
    db.communaute.count({ where: { candidatureLe: { gte: ilYa1h } } }),
  ]);
  if (parContact >= 3 || parHeure >= 30) {
    return { message: "Trop de candidatures envoyées pour le moment. Réessaie plus tard.", valeurs };
  }

  // Une même communauté ne peut pas être en attente ou validée deux fois (nom comparé sans accents ni casse).
  const proches = await db.communaute.findMany({
    where: { slug: { startsWith: slugifier(d.nom) }, statut: { in: ["candidature", "validee"] } },
    select: { nom: true, statut: true },
  });
  const doublon = proches.find((p) => slugifier(p.nom) === slugifier(d.nom));
  if (doublon) {
    return {
      message:
        doublon.statut === "validee"
          ? "Cette communauté est déjà sur Agora Tech. Contacte son responsable ou l'IFT."
          : "Une candidature pour cette communauté est déjà en cours d'examen.",
      valeurs,
    };
  }

  await db.communaute.create({
    data: {
      slug: await slugLibre(d.nom),
      nom: d.nom,
      description: d.description,
      themes: d.themes,
      siteWeb: d.siteWeb ?? null,
      reseaux: extraireReseaux(d),
      contactNom: d.contactNom,
      contactEmail: d.contactEmail,
      contactTelephone: d.contactTelephone,
    },
  });
  synchroniserApres();
  await notifierCandidature(d.nom);
  return { ok: true };
}
