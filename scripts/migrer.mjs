// Applique les migrations au moment du build, sauf pour les déploiements de prévisualisation Vercel :
// une branche de test ne doit jamais modifier la base de production.
import { execSync } from "node:child_process";

if (process.env.VERCEL_ENV === "preview") {
  console.log("Prévisualisation Vercel : migrations NON appliquées (base de production protégée).");
} else {
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
}
