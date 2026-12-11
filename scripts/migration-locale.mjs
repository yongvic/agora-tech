// Crée une nouvelle migration sans base de développement lancée : une base jetable (prisma dev) sert de cible.
// Usage : node scripts/migration-locale.mjs <nom_de_la_migration>
import { exec } from "node:child_process";
import { promisify } from "node:util";
import { startPrismaDevServer } from "@prisma/dev";

const nom = process.argv[2];
if (!nom || !/^[a-z0-9_]+$/.test(nom)) {
  console.error("Usage : node scripts/migration-locale.mjs <nom_en_minuscules>");
  process.exit(1);
}
const serveur = await startPrismaDevServer({ name: "agora-migration", persistenceMode: "stateless", port: 51330, databasePort: 51331, shadowDatabasePort: 51332 });
const url = serveur.database.connectionString;
const ombre = url.replace(":51331/", ":51332/");
try {
  const env = { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url, SHADOW_DATABASE_URL: ombre };
  await promisify(exec)("npx prisma migrate deploy", { env });
  const { stdout } = await promisify(exec)(`npx prisma migrate dev --create-only --name ${nom}`, { env });
  console.log(stdout);
} finally {
  await serveur.close();
}
