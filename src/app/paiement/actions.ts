'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { urlSite } from '@/lib/config';
import { PRIX, stripe } from '@/lib/stripe';
import { supabaseServeur } from '@/lib/supabase/server';

export type EtatPaiement = { erreur?: string };

export async function payer(_: EtatPaiement, f: FormData): Promise<EtatPaiement> {
  if (f.get('cgv') !== 'on') return { erreur: 'Coche l’acceptation des CGV pour continuer.' };
  if (f.get('renonciation') !== 'on') return { erreur: 'Pour accéder tout de suite au logiciel, coche la demande d’accès immédiat.' };
  const mode = f.get('mode') === '3x' && PRIX.troisFois ? '3x' : '1x';
  const prix = mode === '3x' ? PRIX.troisFois : PRIX.unFois;
  if (!prix) return { erreur: 'Le paiement n’est pas encore configuré.' };

  const supabase = await supabaseServeur();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect('/connexion?suite=/paiement');

  const h = await headers();
  const hote = h.get('x-forwarded-host') ?? h.get('host');
  const site = process.env.NEXT_PUBLIC_SITE_URL ? urlSite() : `${h.get('x-forwarded-proto') ?? 'https'}://${hote}`;
  const metadata = { user_id: data.user.id, renonciation_le: new Date().toISOString() };

  const session = await stripe().checkout.sessions.create({
    mode: mode === '3x' ? 'subscription' : 'payment',
    line_items: [{ price: prix, quantity: 1 }],
    client_reference_id: data.user.id,
    customer_email: data.user.email,
    metadata,
    ...(mode === '3x' ? { subscription_data: { metadata } } : { customer_creation: 'always' as const, invoice_creation: { enabled: true, invoice_data: { metadata } } }),
    allow_promotion_codes: true,
    billing_address_collection: 'required',
    tax_id_collection: { enabled: true },
    locale: 'fr',
    success_url: `${site}/paiement/merci?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/paiement`,
  });
  if (!session.url) return { erreur: 'Paiement indisponible pour le moment, réessaie.' };
  redirect(session.url);
}
