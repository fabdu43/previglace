'use server';
import { redirect } from 'next/navigation';
import { utilisateurConnecte } from '@/lib/auth/session';
import { urlSite } from '@/lib/config';
import { PRIX, stripe } from '@/lib/stripe';

export type EtatPaiement = { erreur?: string };

export async function payer(_: EtatPaiement, f: FormData): Promise<EtatPaiement> {
  if (f.get('cgv') !== 'on') return { erreur: 'Coche l’acceptation des CGV pour continuer.' };
  if (f.get('renonciation') !== 'on') return { erreur: 'Pour accéder tout de suite au logiciel, coche la demande d’accès immédiat.' };
  const mode = f.get('mode') === '3x' && PRIX.troisFois ? '3x' : '1x';
  const prix = mode === '3x' ? PRIX.troisFois : PRIX.unFois;
  if (!prix) return { erreur: 'Le paiement n’est pas encore configuré.' };

  const utilisateur = await utilisateurConnecte();
  if (!utilisateur) redirect('/connexion?suite=/paiement');

  const site = await urlSite();
  const metadata = { user_id: utilisateur.id, renonciation_le: new Date().toISOString() };

  const session = await stripe().checkout.sessions.create({
    mode: mode === '3x' ? 'subscription' : 'payment',
    line_items: [{ price: prix, quantity: 1 }],
    client_reference_id: utilisateur.id,
    customer_email: utilisateur.email,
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
