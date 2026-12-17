export const migrationAdhesions = "20261217120000_adhesions_communaute";
// Empreinte du fichier historique avec BOM, dans 0dbea97.
const empreinteBom = "effcd150cdd1587bdd13656bd7f90948ac34ca40b989664bbfff56a6c9a88174";

export function panneBomConnue(echec) {
  return echec.checksum === empreinteBom && echec.applied_steps_count === 0 &&
    echec.logs?.includes("42601") &&
    /syntax error at or near [\\"]*(?:\uFEFF|\\u\{feff\}|\\ufeff)CREATE/i.test(echec.logs);
}

export async function verifierRepriseAdhesions(client, schema) {
  const table = `"${schema.replaceAll('"', '""')}"."_prisma_migrations"`;
  const historique = await client.query("SELECT to_regclass($1) IS NOT NULL AS existe", [table]);
  if (!historique.rows[0].existe) return false;
  const { rows } = await client.query(
    `SELECT checksum, applied_steps_count, logs
     FROM ${table}
     WHERE migration_name = $1 AND finished_at IS NULL AND rolled_back_at IS NULL`,
    [migrationAdhesions],
  );
  if (rows.length === 0) return false;
  const refuse = () => new Error(`Reprise automatique refusée pour ${migrationAdhesions} : échec différent du BOM connu ou schéma partiellement modifié.`);
  if (rows.length !== 1 || !panneBomConnue(rows[0])) throw refuse();

  const { rows: schemaActuel } = await client.query(
    `SELECT
       EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
               WHERE n.nspname = $1 AND t.typname IN ('ModeAdhesion', 'StatutAdhesion'))
       OR EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = $1 AND c.relname IN ('membre_communaute', 'membre_communaute_communauteId_statut_idx'))
       OR EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'communaute'
                  AND column_name IN ('couleurAccent', 'frequence', 'modeAdhesion', 'questionsAdhesion'))
       AS modifie`,
    [schema],
  );
  if (schemaActuel[0].modifie) throw refuse();
  return true;
}
