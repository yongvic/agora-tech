// Applique les migrations au moment du build, sauf pour les déploiements de prévisualisation Vercel :
// une branche de test ne doit jamais modifier la base de production.
// Site de démonstration (AGORA_DEMO=1) : chaque déploiement remet aussi les données fictives à zéro.
import { execSync } from "node:child_process";

if (process.env.VERCEL_ENV === "preview") {
  console.log("Prévisualisation Vercel : migrations NON appliquées (base de production protégée).");
} else {
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
  if (process.env.AGORA_DEMO === "1") {
    const { default: pg } = await import("pg");
    const { reinitialiserDemo } = await import("./donnees-demo.mjs");
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
    await client.connect();
    try {
      await reinitialiserDemo(client);
      console.log("Site de démonstration : données fictives remises à zéro.");
    } finally {
      await client.end();
    }
  }
}
