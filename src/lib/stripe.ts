import 'server-only';
import Stripe from 'stripe';

export function stripe() {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) throw new Error('STRIPE_SECRET_KEY manquante');
  return new Stripe(cle);
}

/** Identifiants des prix créés dans Stripe : forfait en 1 fois, et échéance mensuelle du paiement en 3 fois (optionnel). */
export const PRIX = {
  unFois: process.env.STRIPE_PRICE_1X ?? '',
  troisFois: process.env.STRIPE_PRICE_3X ?? '',
};

/** Prix affiché sur la page de paiement (TTC, en euros), le montant réel est celui du prix Stripe. */
export const PRIX_AFFICHE_TTC = Number(process.env.NEXT_PUBLIC_PRIX_FORFAIT_TTC ?? '') || null;
