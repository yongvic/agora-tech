// Donne un rôle à un compte existant (ex. créer le premier admin IFT).
// Usage : npm run promouvoir -- email@exemple.org admin_ift
import "dotenv/config";
import pg from "pg";

const ROLES = ["admin_ift", "responsable", "partenaire", "participant"];
const [email, role] = process.argv.slice(2);

if (!email || !ROLES.includes(role)) {
  console.error(`Usage : npm run promouvoir -- <email> <${ROLES.join("|")}>`);
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const res = await client.query('UPDATE "user" SET role = $1, "updatedAt" = now() WHERE email = $2', [role, email.toLowerCase()]);
  if (res.rowCount === 0) {
    console.error(`Aucun compte avec l'email ${email}. Créez-le d'abord via /inscription.`);
    process.exitCode = 1;
  } else {
    console.log(`${email} a maintenant le rôle ${role}.`);
  }
} finally {
  await client.end();
}
