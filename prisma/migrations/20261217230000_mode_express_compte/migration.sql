-- Audit du 17/12 : une saisie express sur un compte déjà existant ne vaut pas présence vérifiée.
-- Valeur d'enum ajoutée seule : PostgreSQL ne permet pas de l'utiliser dans la même transaction.
ALTER TYPE "ModePresence" ADD VALUE IF NOT EXISTS 'express_compte';
