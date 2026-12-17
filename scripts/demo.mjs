// Site de démonstration local : base séparée (prisma dev « agora-demo »), données réalistes, site sur
// http://localhost:3100. Ne touche ni à la base de développement ni à la production, n'envoie aucun email.
// Usage : npm run demo            (crée les données au premier lancement, puis les garde)
//         npm run demo -- --neuf  (repart d'une base vide)
//         npm run demo -- --ephemere  (base isolée sans persistance, avec pistes locales, port 3110)
//
// Comptes de test (mot de passe commun : MOT_DE_PASSE ci-dessous) :
//   admin@demo.test (admin IFT) · awa@demo.test (responsable) · kossi@demo.test (participant)
//   sena@demo.test (partenaire validé)
import { spawn } from "node:child_process";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import "dotenv/config";
import { startPrismaDevServer } from "@prisma/dev";
import { killServer } from "@prisma/dev/internal/state";
import pg from "pg";
import { MOT_DE_PASSE_DEMO, distinguerTelephonesDemo, remplirDemo } from "./donnees-demo.mjs";

const MOT_DE_PASSE = MOT_DE_PASSE_DEMO;
const ephemere = process.argv.includes("--ephemere");
const PORT = ephemere ? 3110 : 3100;

// Une démo arrêtée brutalement laisse son état « en cours » : on le nettoie avant de redémarrer.
if (!ephemere) await killServer("agora-demo").catch(() => false);
console.log("Démarrage de la base de démonstration…");
const serveur = await startPrismaDevServer(ephemere
  ? { name: "agora-apercu-local", persistenceMode: "stateless", port: 51370, databasePort: 51371, shadowDatabasePort: 51372 }
  : { name: "agora-demo", persistenceMode: "stateful", port: 51360, databasePort: 51361, shadowDatabasePort: 51362 });
console.log("Base prête, migrations…");
const url = serveur.database.connectionString;
const env = { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, BETTER_AUTH_URL: `http://localhost:${PORT}`, AGORA_APERCU_LOCAL: ephemere ? "1" : "0" };
// Jamais d'envoi réel ni de synchro Notion depuis la démo. Les variables sont mises à vide (et non supprimées) :
// Next.js relit .env au démarrage mais ne remplace jamais une variable déjà définie.
for (const k of ["GMAIL_USER", "GMAIL_APP_PASSWORD", "NOTION_TOKEN", "NOTION_PAGE_ID", "NOTION_DEMO_TOKEN", "NOTION_DEMO_PAGE_ID", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "VERCEL_PROJECT_PRODUCTION_URL", "CRON_SECRET"]) env[k] = "";
if (ephemere) {
  for (const k of ["BLOB_READ_WRITE_TOKEN", "GEMINI_API_KEY", "WHATSAPP_ACCESS_TOKEN", "WHATSAPP_TOKEN"]) env[k] = "";
}
env.AGORA_DEMO = "1";

const db = new pg.Client({ connectionString: url });
await db.connect();
if (process.argv.includes("--neuf")) {
  const { rows } = await db.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`);
  for (const t of rows) await db.query(`DROP TABLE IF EXISTS "${t.tablename}" CASCADE`);
  for (const t of (await db.query(`SELECT typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname='public' AND t.typtype='e'`)).rows)
    await db.query(`DROP TYPE IF EXISTS "${t.typname}" CASCADE`);
}
await promisify(exec)("npx prisma migrate deploy", { env });
const deja = Number((await db.query(`SELECT count(*) FROM "user"`)).rows[0].count);
if (deja === 0) await remplirDemo(db, { inclurePistesLocales: ephemere });
await distinguerTelephonesDemo(db);
await db.end();

console.log(`\nDémo prête : http://localhost:${PORT}  (mot de passe des comptes : ${MOT_DE_PASSE})\n`);
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", String(PORT)], { env, stdio: "inherit" });
const arreter = async (code = 0) => {
  site.kill();
  await serveur.close();
  process.exit(typeof code === "number" ? code : 0);
};
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);
site.on("exit", arreter);
