import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { slugIntervenant } from "@/lib/intervenants-regles";

// Annuaire des intervenants (série 17). Une fiche n'est publique qu'après l'accord écrit de la personne :
// un lien personnel lui est envoyé par email ; le même lien lui permet ensuite de retirer sa fiche à tout moment.
export const TAG_INTERVENANTS = "intervenants";
export const tagIntervenant = (slug: string) => `intervenant:${slug}`;

export const empreinte = (jeton: string) => createHash("sha256").update(jeton).digest("base64url");

// Jeton envoyé par email, jamais stocké en clair (seule son empreinte est en base).
export function nouveauJeton() {
  const jeton = randomBytes(24).toString("base64url");
  return { jeton, empreinte: empreinte(jeton) };
}

export async function slugIntervenantLibre(nom: string) {
  const base = slugIntervenant(nom);
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await db.intervenant.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function intervenantParJeton(jeton: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(jeton)) return null;
  return db.intervenant.findUnique({
    where: { jetonConsentement: empreinte(jeton) },
    select: { id: true, slug: true, nom: true, fonction: true, bio: true, sujets: true, liens: true, statut: true, communaute: { select: { nom: true } } },
  });
}

export async function intervenantsPublics() {
  "use cache";
  cacheTag(TAG_INTERVENANTS);
  return db.intervenant.findMany({
    where: { statut: "public" },
    orderBy: { nom: "asc" },
    select: { slug: true, nom: true, fonction: true, sujets: true, _count: { select: { evenements: { where: { evenement: { statut: "publie" } } } } } },
  });
}

export async function intervenantPublic(slug: string) {
  "use cache";
  cacheTag(TAG_INTERVENANTS, tagIntervenant(slug));
  const i = await db.intervenant.findFirst({
    where: { slug, statut: "public" },
    select: {
      id: true,
      slug: true,
      nom: true,
      fonction: true,
      bio: true,
      sujets: true,
      liens: true,
      communaute: { select: { nom: true, slug: true, statut: true } },
      evenements: {
        where: { evenement: { statut: "publie" } },
        select: { evenement: { select: { slug: true, titre: true, debut: true, fin: true, communaute: { select: { nom: true } }, avis: { where: { masque: false, noteIntervenants: { not: null } }, select: { noteIntervenants: true } } } } },
        orderBy: { evenement: { debut: "desc" } },
      },
    },
  });
  if (!i) return null;
  const notes = i.evenements.flatMap((e) => e.evenement.avis.map((a) => a.noteIntervenants!));
  return {
    ...i,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- on retire les avis de la réponse
    evenements: i.evenements.map(({ evenement: { avis: _avis, ...e } }) => e),
    // Note « intervenants » des avis vérifiés : affichée à partir de 3 avis seulement.
    note: notes.length >= 3 ? { moyenne: Math.round((notes.reduce((a, b) => a + b, 0) / notes.length) * 10) / 10, avis: notes.length } : null,
  };
}

// Intervenants publics d'un événement (page de l'événement).
export async function intervenantsEvenement(evenementId: string) {
  return db.intervenant.findMany({
    where: { statut: "public", evenements: { some: { evenementId } } },
    orderBy: { nom: "asc" },
    select: { slug: true, nom: true, fonction: true },
  });
}
