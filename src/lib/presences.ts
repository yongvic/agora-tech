import "server-only";
import { db } from "@/lib/db";

// ─── Intégrité des présences (décision du 11/12) ─────────────────────────────
// Le passeport express est saisi par l'organisateur lui-même : sans contrôle, il pourrait gonfler ses chiffres.
// 1. Plafond de nouveaux passeports express par événement : 15 % de la capacité, 5 au minimum.
// 2. Une présence express ne compte pour les trophées et les conventions qu'une fois l'email confirmé
//    par la personne (lien de vérification ou choix du mot de passe).
export const plafondExpress = (capacite: number) => Math.max(5, Math.ceil(capacite * 0.15));

// Filtre Prisma des présences « vérifiées » : QR, coche dans la liste des inscrits, ou passeport express confirmé.
// Une saisie express sur un compte existant (express_compte) ne compte jamais : l'email et le téléphone
// d'une personne suffiraient sinon à la déclarer présente.
export const PRESENCE_VERIFIEE = {
  OR: [{ mode: { in: ["qr" as const, "manuel" as const] } }, { mode: "express" as const, user: { emailVerified: true } }],
};

// Passeports express créés à l'entrée de cet événement (ceux qui consomment le plafond).
export async function expressCrees(evenementId: string) {
  return db.presence.count({ where: { evenementId, mode: "express", user: { passeport: { origine: "express_sur_place" }, emailVerified: false } } });
}
