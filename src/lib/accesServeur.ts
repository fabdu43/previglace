import 'server-only';
import type Stripe from 'stripe';
import { accesDepuisSession, etatAcces, finPaiement3Fois, type EtatAcces } from './acces';
import { stripe } from './stripe';
import { supabaseAdmin, supabaseServeur } from './supabase/server';

/** Utilisateur connecté et état de son accès. */
export async function utilisateurEtAcces(): Promise<{ userId: string | null; email: string | null; prenom: string; acces: EtatAcces }> {
  const supabase = await supabaseServeur();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { userId: null, email: null, prenom: '', acces: { ok: false, raison: 'aucun' } };
  const { data: ligne } = await supabase.from('acces').select('statut, expire_le').eq('user_id', user.id).maybeSingle();
  return { userId: user.id, email: user.email ?? null, prenom: String(user.user_metadata?.prenom ?? ''), acces: etatAcces(ligne) };
}

/**
 * Enregistre l'accès à partir d'une session Checkout payée. Idempotent : appelé par le webhook
 * et par la page de remerciement, le premier arrivé écrit, le second ne change rien.
 */
export async function enregistrerPaiement(session: Stripe.Checkout.Session): Promise<boolean> {
  const ligne = accesDepuisSession({
    id: session.id,
    mode: session.mode,
    payment_status: session.payment_status,
    amount_total: session.amount_total,
    customer: typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null,
    subscription: typeof session.subscription === 'string' ? session.subscription : session.subscription?.id ?? null,
    client_reference_id: session.client_reference_id,
    metadata: session.metadata,
  });
  if (!ligne) return false;
  const admin = supabaseAdmin();
  const { data: existante } = await admin.from('acces').select('stripe_checkout_session').eq('user_id', ligne.user_id).maybeSingle();
  if (existante?.stripe_checkout_session === session.id) return true;
  const { error } = await admin.from('acces').upsert(ligne, { onConflict: 'user_id' });
  if (error) throw new Error(`Écriture de l’accès impossible : ${error.message}`);

  // Paiement en 3 fois : l'abonnement mensuel s'arrête tout seul après la 3e échéance.
  if (ligne.stripe_subscription) {
    const s = stripe();
    const sub = await s.subscriptions.retrieve(ligne.stripe_subscription);
    if (!sub.cancel_at) {
      await s.subscriptions.update(sub.id, { cancel_at: finPaiement3Fois(new Date(sub.start_date * 1000)), proration_behavior: 'none' });
    }
  }
  return true;
}

export async function marquerRembourse(customerId: string) {
  const admin = supabaseAdmin();
  const { error } = await admin.from('acces').update({ statut: 'rembourse', updated_at: new Date().toISOString() }).eq('stripe_customer', customerId);
  if (error) throw new Error(error.message);
}
