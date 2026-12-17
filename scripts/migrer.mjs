// Applique les migrations au moment du build, sauf pour les déploiements de prévisualisation Vercel :
// une branche de test ne doit jamais modifier la base de production.
// Site de démonstration (AGORA_DEMO=1) : chaque déploiement remet aussi les données fictives à zéro.
import { exec } from "node:child_process";
import { promisify } from "node:util";
import "dotenv/config";
import { migrationAdhesions, verifierRepriseAdhesions } from "./reprise-adhesions.mjs";

async function prisma(action) {
  const processus = promisify(exec)(`npx prisma migrate ${action}`);
  processus.child.stdout.pipe(process.stdout);
  processus.child.stderr.pipe(process.stderr);
  await processus;
}

if (process.env.VERCEL_ENV === "preview") {
  console.log("Prévisualisation Vercel : migrations NON appliquées (base de production protégée).");
} else {
  const { default: pg } = await import("pg");
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("URL de migration manquante.");
  const schema = new URL(url).searchParams.get("schema") ?? "public";
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
  await client.connect();
  try {
    // Sérialise le contrôle, la résolution et le déploiement entre builds Agora.
    // Cette clé est distincte du verrou interne utilisé par Prisma dans le sous-processus.
    const { rows } = await client.query("SELECT pg_try_advisory_lock(19396021, 20261217) AS acquis");
    if (!rows[0].acquis) throw new Error("Un autre build Agora applique déjà les migrations sur cette base.");
    if (await verifierRepriseAdhesions(client, schema)) {
      console.log("Reprise de la migration d’adhésion échouée avant sa première instruction.");
      await prisma(`resolve --rolled-back ${migrationAdhesions}`);
    }
    await prisma("deploy");
    if (process.env.AGORA_DEMO === "1") {
      const { reinitialiserDemo } = await import("./donnees-demo.mjs");
      await reinitialiserDemo(client);
      console.log("Site de démonstration : données fictives remises à zéro.");
    }
  } finally {
    await client.end();
  }
}
