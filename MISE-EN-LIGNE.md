# Mise en ligne de PréviGlace sur o2switch

Tout tourne sur le serveur o2switch : le site (Node.js), la base de données (MySQL) et les e-mails (@previglace.fr).
Seuls le paiement (Stripe) et l'assistant IA (API Claude) sont des services extérieurs.

## 1. Base de données (cPanel)

1. cPanel > **Bases de données MySQL** : créer une base (ex. `xxx_previglace`) et un utilisateur avec un mot de passe fort,
   puis ajouter l'utilisateur à la base avec **tous les privilèges**.
2. cPanel > **phpMyAdmin** : sélectionner la base, onglet **Importer**, choisir `db/schema.sql`, Exécuter.
   (Base créée avec une ancienne version : importer aussi les fichiers de `db/migrations/` dans l'ordre.)
3. Noter l'adresse de connexion : `mysql://UTILISATEUR:MOT_DE_PASSE@localhost:3306/NOM_DE_LA_BASE` → `DATABASE_URL`.

## 2. Adresse e-mail d'envoi

1. cPanel > **Comptes de messagerie** : créer (ou réutiliser) `bonjour@previglace.fr`.
2. « Connect Devices » / « Configurer le client de messagerie » : relever le serveur SMTP sortant et le port SSL (465).
   → `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.

## 3. Stripe (paiement)

Les prix des trois formules (149 €, 390 €, 990 €) sont définis dans le logiciel : rien à créer dans Stripe.

1. Developers > API keys : clé secrète → `STRIPE_SECRET_KEY`.
2. Developers > Webhooks : ajouter `https://previglace.fr/api/stripe/webhook` avec les événements
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded` → `STRIPE_WEBHOOK_SECRET`.
3. Settings > Public details : raison sociale, adresse, e-mail ; activer l'envoi des factures et reçus par e-mail.
4. Paiement en 3 fois : actif par défaut. Mettre `PAIEMENT_3X=non` pour le couper.

## 4. Application Node.js (cPanel > Setup Node.js App)

1. Domaine previglace.fr ajouté dans cPanel (Domaines), certificat HTTPS actif (AutoSSL / Let's Encrypt).
2. Récupérer le code du dépôt GitHub dans un dossier, par exemple `~/previglace` (cPanel > Git Version Control, ou Terminal).
3. **Create Application** : Node.js 20 ou plus, mode Production, dossier `previglace`, URL `previglace.fr`,
   fichier de démarrage `.next/standalone/server.js`.
4. Ajouter toutes les variables de `.env.example` dans « Environment variables ».
5. Dans le Terminal cPanel (après avoir collé la commande « source … » affichée par Setup Node.js App) :
   ```bash
   cd ~/previglace
   npm ci
   npm run build
   ```
6. Redémarrer l'application (bouton Restart). Le site répond sur https://previglace.fr.

Mise à jour du site plus tard : récupérer le nouveau code, relancer `npm ci && npm run build`, puis Restart.
