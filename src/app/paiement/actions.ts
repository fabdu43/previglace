'use server';
import { redirect } from 'next/navigation';
import { utilisateurEtAcces, venduesCeMois } from '@/lib/accesServeur';
import { urlSite } from '@/lib/config';
import { MARQUEUR_APP } from '@/lib/acces';
import { estFormule, FORMULES, mensualite3Fois, montantAPayer, paiement3FoisActif, placesParMois } from '@/lib/formules';
import { stripe, stripeConfigure } from '@/lib/stripe';

export type EtatPaiement = { erreur?: string };

export async function payer(_: EtatPaiement, f: FormData): Promise<EtatPaiement> {
  const formule = f.get('formule');
  if (!estFormule(formule)) return { erreur: 'Choisis une formule.' };
  if (f.get('cgv') !== 'on') return { erreur: 'Coche l’acceptation des CGV pour continuer.' };
  if (f.get('renonciation') !== 'on') return { erreur: 'Pour accéder tout de suite au logiciel, coche la demande d’accès immédiat.' };
  if (!stripeConfigure()) return { erreur: 'Le paiement n’est pas encore configuré.' };
  const troisFois = f.get('mode') === '3x' && paiement3FoisActif();

  const { utilisateur, deja } = await utilisateurEtAcces();
  if (!utilisateur) redirect('/connexion?suite=/paiement');

  const prix = montantAPayer(formule, deja);
  if (!prix) return { erreur: 'Tu as déjà cette formule ou une formule supérieure.' };
  const places = placesParMois(formule);
  if (places !== null && (await venduesCeMois(formule)) >= places) {
    return { erreur: 'Plus de place ce mois-ci pour cette formule. Reviens le mois prochain, ou choisis la formule Dossier.' };
  }

  const def = FORMULES[formule];
  const site = await urlSite();
  const montee = prix.deductionCentimes > 0;
  const metadata = { app: MARQUEUR_APP, user_id: utilisateur.id, formule, montee: montee ? 'oui' : 'non', renonciation_le: new Date().toISOString() };
  const nomProduit = montee ? `PréviGlace : passage à la formule ${def.nom} (formule précédente déduite)` : `PréviGlace : formule ${def.nom}`;

  const session = await stripe().checkout.sessions.create({
    mode: troisFois ? 'subscription' : 'payment',
    line_items: [
      troisFois
        ? { quantity: 1, price_data: { currency: 'eur', unit_amount: mensualite3Fois(prix.montantCentimes), recurring: { interval: 'month' }, product_data: { name: `${nomProduit}, paiement en 3 fois` }, tax_behavior: 'inclusive' } }
        : { quantity: 1, price_data: { currency: 'eur', unit_amount: prix.montantCentimes, product_data: { name: nomProduit }, tax_behavior: 'inclusive' } },
    ],
    client_reference_id: utilisateur.id,
    customer_email: utilisateur.email,
    metadata,
    ...(troisFois ? { subscription_data: { metadata } } : { customer_creation: 'always' as const, invoice_creation: { enabled: true, invoice_data: { metadata } } }),
    allow_promotion_codes: true,
    billing_address_collection: 'required',
    tax_id_collection: { enabled: true },
    locale: 'fr',
    success_url: `${site}/paiement/merci?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/paiement?formule=${formule}`,
  });
  if (!session.url) return { erreur: 'Paiement indisponible pour le moment, réessaie.' };
  redirect(session.url);
}
