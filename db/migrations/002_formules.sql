-- Ajout des formules (Dossier 149 €, Dossier + coaching 390 €, Accompagnement 990 €).
-- À importer dans phpMyAdmin si la base a été créée avec une version précédente de db/schema.sql.
ALTER TABLE acces
  ADD COLUMN formule ENUM('dossier', 'coaching', 'accompagnement') NOT NULL DEFAULT 'dossier' AFTER statut,
  ADD KEY acces_formule_paye (formule, paye_le);
