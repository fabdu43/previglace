import 'server-only';
import Stripe from 'stripe';

export function stripe() {
  const cle = process.env.STRIPE_SECRET_KEY;
  if (!cle) throw new Error('STRIPE_SECRET_KEY manquante');
  return new Stripe(cle);
}

export const stripeConfigure = () => !!process.env.STRIPE_SECRET_KEY;
