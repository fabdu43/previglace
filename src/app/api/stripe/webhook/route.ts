import type Stripe from 'stripe';
import { enregistrerPaiement, marquerRembourse } from '@/lib/accesServeur';
import { stripe } from '@/lib/stripe';

export const runtime = 'nodejs';

/** Événements Stripe : ouverture de l'accès après paiement, fermeture après remboursement. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get('stripe-signature');
  if (!secret || !signature) return new Response('Configuration manquante', { status: 400 });

  let evt: Stripe.Event;
  try {
    evt = await stripe().webhooks.constructEventAsync(await req.text(), signature, secret);
  } catch {
    return new Response('Signature invalide', { status: 400 });
  }

  try {
    switch (evt.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await enregistrerPaiement(evt.data.object);
        break;
      case 'charge.refunded': {
        const charge = evt.data.object;
        const client = typeof charge.customer === 'string' ? charge.customer : charge.customer?.id;
        if (charge.refunded && client) await marquerRembourse(client);
        break;
      }
    }
  } catch (e) {
    // Stripe renverra l'événement plus tard.
    console.error('Webhook Stripe', evt.type, e);
    return new Response('Erreur de traitement', { status: 500 });
  }
  return Response.json({ recu: true });
}
