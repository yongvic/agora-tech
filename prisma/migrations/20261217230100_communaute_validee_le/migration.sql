-- Audit du 17/12 : date de première validation, distincte de la dernière décision (traiteeLe).
ALTER TABLE "communaute" ADD COLUMN "valideeLe" TIMESTAMP(3);

-- Reprise : pour une communauté validée ou suspendue, la meilleure estimation connue est la dernière décision.
UPDATE "communaute" SET "valideeLe" = "traiteeLe" WHERE "statut" IN ('validee', 'suspendue') AND "traiteeLe" IS NOT NULL;

-- Reprise des présences express passées : celles d'un compte dont le passeport n'a pas été créé sur place
-- étaient des saisies sur un compte existant. Elles cessent de compter comme vérifiées.
UPDATE "presence" p SET "mode" = 'express_compte'
WHERE p."mode" = 'express'
  AND NOT EXISTS (SELECT 1 FROM "passeport" pa WHERE pa."userId" = p."userId" AND pa."origine" = 'express_sur_place');
