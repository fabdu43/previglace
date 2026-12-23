-- PréviGlace : schéma MySQL / MariaDB (o2switch, cPanel > phpMyAdmin > Importer).
-- Encodage utf8mb4 pour les accents et les emojis.

CREATE TABLE IF NOT EXISTS utilisateurs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  mot_de_passe_hash VARCHAR(255) NOT NULL,
  prenom VARCHAR(100) NOT NULL DEFAULT '',
  nom VARCHAR(100) NOT NULL DEFAULT '',
  email_verifie_le DATETIME NULL,
  cree_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY utilisateurs_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sessions de connexion : on ne stocke que l'empreinte SHA-256 du jeton du cookie.
CREATE TABLE IF NOT EXISTS sessions (
  id_hash CHAR(64) NOT NULL PRIMARY KEY,
  utilisateur_id CHAR(36) NOT NULL,
  expire_le DATETIME NOT NULL,
  cree_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY sessions_utilisateur (utilisateur_id),
  CONSTRAINT sessions_utilisateur_fk FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Liens envoyés par e-mail (vérification d'adresse, mot de passe oublié), à usage unique.
CREATE TABLE IF NOT EXISTS jetons (
  id_hash CHAR(64) NOT NULL PRIMARY KEY,
  utilisateur_id CHAR(36) NOT NULL,
  type ENUM('verification', 'reinitialisation') NOT NULL,
  expire_le DATETIME NOT NULL,
  KEY jetons_utilisateur (utilisateur_id),
  CONSTRAINT jetons_utilisateur_fk FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tentatives de connexion ratées, pour bloquer les essais de mots de passe en rafale.
CREATE TABLE IF NOT EXISTS tentatives_connexion (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  ip VARCHAR(64) NOT NULL DEFAULT '',
  cree_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY tentatives_email (email, cree_le),
  KEY tentatives_ip (ip, cree_le)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Un projet par client en V1 ; données du prévisionnel en JSON (texte).
CREATE TABLE IF NOT EXISTS projets (
  id CHAR(36) NOT NULL PRIMARY KEY,
  utilisateur_id CHAR(36) NOT NULL,
  nom VARCHAR(255) NOT NULL DEFAULT 'Mon projet',
  donnees LONGTEXT NOT NULL,
  cree_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modifie_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY projets_utilisateur (utilisateur_id),
  CONSTRAINT projets_utilisateur_fk FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Droit d'accès payé (forfait unique, durée limitée), écrit après le paiement Stripe.
CREATE TABLE IF NOT EXISTS acces (
  utilisateur_id CHAR(36) NOT NULL PRIMARY KEY,
  statut ENUM('actif', 'rembourse', 'suspendu') NOT NULL,
  formule ENUM('dossier', 'coaching', 'accompagnement') NOT NULL DEFAULT 'dossier',
  mode_paiement ENUM('1x', '3x', 'offert') NOT NULL,
  paye_le DATETIME NOT NULL,
  expire_le DATETIME NOT NULL,
  montant_ttc_centimes INT NULL,
  stripe_checkout_session VARCHAR(255) NULL,
  stripe_customer VARCHAR(255) NULL,
  stripe_subscription VARCHAR(255) NULL,
  renonciation_retractation_le DATETIME NULL,
  modifie_le DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY acces_session (stripe_checkout_session),
  KEY acces_customer (stripe_customer),
  KEY acces_formule_paye (formule, paye_le),
  CONSTRAINT acces_utilisateur_fk FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
