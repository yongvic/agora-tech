-- Lot 7 : statuts en listes fermées (enums).
-- Conversion SUR PLACE (ALTER ... TYPE ... USING) : aucune donnée n'est effacée, les index restent.
-- Une valeur inconnue ferait échouer la migration au lieu d'être perdue.

CREATE TYPE "Role" AS ENUM ('admin_ift', 'responsable', 'partenaire', 'participant');
CREATE TYPE "StatutMessage" AS ENUM ('en_attente', 'envoi', 'envoye', 'echec');
CREATE TYPE "StatutLettre" AS ENUM ('brouillon', 'validee', 'envoyee');
CREATE TYPE "StatutPartenaire" AS ENUM ('candidature', 'valide', 'refuse');
CREATE TYPE "StatutProposition" AS ENUM ('envoyee', 'acceptee', 'declinee');
CREATE TYPE "StatutOpportunite" AS ENUM ('publiee', 'retiree');
CREATE TYPE "StatutTrophees" AS ENUM ('preparation', 'vote_ouvert', 'close', 'publiee');

ALTER TABLE "user" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "user" ALTER COLUMN "role" TYPE "Role" USING ("role"::text::"Role");
ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT 'participant';

ALTER TABLE "file_message" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "file_message" ALTER COLUMN "statut" TYPE "StatutMessage" USING ("statut"::text::"StatutMessage");
ALTER TABLE "file_message" ALTER COLUMN "statut" SET DEFAULT 'en_attente';

ALTER TABLE "lettre_info" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "lettre_info" ALTER COLUMN "statut" TYPE "StatutLettre" USING ("statut"::text::"StatutLettre");
ALTER TABLE "lettre_info" ALTER COLUMN "statut" SET DEFAULT 'brouillon';

ALTER TABLE "partenaire" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "partenaire" ALTER COLUMN "statut" TYPE "StatutPartenaire" USING ("statut"::text::"StatutPartenaire");
ALTER TABLE "partenaire" ALTER COLUMN "statut" SET DEFAULT 'candidature';

ALTER TABLE "proposition_soutien" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "proposition_soutien" ALTER COLUMN "statut" TYPE "StatutProposition" USING ("statut"::text::"StatutProposition");
ALTER TABLE "proposition_soutien" ALTER COLUMN "statut" SET DEFAULT 'envoyee';

ALTER TABLE "opportunite" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "opportunite" ALTER COLUMN "statut" TYPE "StatutOpportunite" USING ("statut"::text::"StatutOpportunite");
ALTER TABLE "opportunite" ALTER COLUMN "statut" SET DEFAULT 'publiee';

ALTER TABLE "edition_trophees" ALTER COLUMN "statut" DROP DEFAULT;
ALTER TABLE "edition_trophees" ALTER COLUMN "statut" TYPE "StatutTrophees" USING ("statut"::text::"StatutTrophees");
ALTER TABLE "edition_trophees" ALTER COLUMN "statut" SET DEFAULT 'preparation';
