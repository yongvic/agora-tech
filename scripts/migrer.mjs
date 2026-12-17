// Applique les migrations au moment du build, sauf pour les déploiements de prévisualisation Vercel :
// une branche de test ne doit jamais modifier la base de production.
// Site de démonstration (AGORA_DEMO=1) : chaque déploiement remet aussi les données fictives à zéro.
import { execSync } from "node:child_process";

if (process.env.VERCEL_ENV === "preview") {
  console.log("Prévisualisation Vercel : migrations NON appliquées (base de production protégée).");
} else {
  // Vercel a pu enregistrer la première exécution de cette migration comme échouée :
  // le fichier SQL contenait un BOM UTF-8 avant CREATE TYPE. Elle échouait sur la toute
  // première instruction, donc aucune modification de schéma n'a été appliquée.
  // Ne réinitialiser que cette migration précise, et seulement si Prisma la marque échouée.
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT 1 FROM "_prisma_migrations" WHERE migration_name = $1 AND finished_at IS NULL AND rolled_back_at IS NULL AND logs IS NOT NULL LIMIT 1`,
      ["20261217120000_adhesions_communaute"],
    );
    if (rows.length) {
      console.log("Reprise de la migration d’adhésion échouée avant sa première instruction.");
      execSync("npx prisma migrate resolve --rolled-back 20261217120000_adhesions_communaute", { stdio: "inherit" });
    }
  } finally {
    await client.end();
  }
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
