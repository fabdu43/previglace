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

Le site est envoyé **déjà compilé** (paquet `previglace-o2switch.zip`, fabriqué par `npm run paquet`) :
pas de `npm install` ni de build sur le serveur.

1. Domaine previglace.fr présent dans cPanel (Domaines), certificat HTTPS actif (AutoSSL / Let's Encrypt).
2. cPanel > **Gestionnaire de fichiers** : dans le dossier personnel (là où on voit `public_html`), **Charger**
   `previglace-o2switch.zip`, puis clic droit > **Extraire**. On obtient le dossier `previglace`.
3. cPanel > **Setup Node.js App** > **Create Application** :
   - Node.js version : la plus récente proposée (20 ou plus) ;
   - Application mode : Production ;
   - Application root : `previglace` ;
   - Application URL : `previglace.fr` ;
   - Application startup file : `serveur/server.js`.
   Cliquer **Create**.
4. Dans la même page, **Environment variables** : ajouter une à une les variables de `.env.example`
   (au minimum `NEXT_PUBLIC_SITE_URL`, `DATABASE_URL`, les `SMTP_*`, `MAIL_FROM`, les deux clés Stripe). **Save**.
5. **Restart**. Le site répond sur https://previglace.fr.
   Ne pas cliquer « Run NPM Install » : tout est déjà dans le paquet.

En cas de page d'erreur : le journal est dans le dossier `previglace` (fichier `stderr.log`) ou dans
cPanel > Setup Node.js App. Les variables changées ne comptent qu'après Restart.

## Mise à jour du site plus tard

Fabriquer un nouveau paquet (`npm run paquet`), le charger et l'extraire par-dessus le dossier `previglace`
(remplacer les fichiers), importer dans phpMyAdmin les nouvelles migrations de `db/migrations/` s'il y en a, puis Restart.
