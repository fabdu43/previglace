# Mise en ligne de PréviGlace

## 1. Supabase (base de données et comptes)

1. Créer un projet sur supabase.com, région Europe (Paris ou Francfort).
2. SQL Editor : coller et exécuter `supabase/migrations/0001_comptes_projets_acces.sql`.
3. Authentication > URL Configuration : Site URL = `https://previglace.fr`, Redirect URLs = `https://previglace.fr/auth/confirm`.
4. Authentication > Email Templates (confirmation et mot de passe oublié) : remplacer le lien par
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&suite=/paiement`
   (pour « Reset password » : `type=recovery&suite=/nouveau-mot-de-passe`).
5. Project Settings > API Keys : récupérer l'URL, la clé publishable et la clé secrète.

## 2. Stripe (paiement)

1. Créer un produit « Forfait PréviGlace » avec un prix unique TTC → `STRIPE_PRICE_1X`.
2. Optionnel, paiement en 3 fois : sur le même produit, un prix récurrent mensuel égal au tiers du forfait → `STRIPE_PRICE_3X`.
3. Developers > Webhooks : ajouter `https://previglace.fr/api/stripe/webhook` avec les événements
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded` → `STRIPE_WEBHOOK_SECRET`.
4. Settings > Public details : raison sociale, adresse, e-mail ; activer l'envoi des factures et reçus par e-mail.

## 3. Serveur

Le site est une application Node.js (Next.js). Sur le serveur :

```bash
npm ci
npm run build
# puis lancer .next/standalone/server.js avec Node 20 ou plus (copier .next/static et public à côté)
```

Renseigner toutes les variables de `.env.example` dans l'environnement du serveur, puis pointer previglace.fr dessus en HTTPS.
