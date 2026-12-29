import { type NextRequest } from 'next/server';
import { utilisateurEtAcces, venduesCeMois } from '@/lib/accesServeur';
import { MARQUEUR_APP } from '@/lib/acces';
import { urlSite } from '@/lib/config';
import { estFormule, FORMULES, mensualite3Fois, montantAPayer, paiement3FoisActif, placesParMois } from '@/lib/formules';
import { journaliser } from '@/lib/journal';
import { origineAcceptee, reponseFormulaire } from '@/lib/redirection';
import { stripe, stripeConfigure } from '@/lib/stripe';

/**
 * Départ vers le paiement Stripe (route classique, plus de « server action » : voir /auth/connexion).
 * Un envoi répété après une coupure réseau crée seulement une seconde page de paiement Stripe,
 * jamais un second paiement.
 */
export async function POST(req: NextRequest) {
  let formule = '';
  let seule = false;
  const retour = (erreur: string) => reponseFormulaire(req, `/paiement?erreur=${erreur}${formule ? `&formule=${formule}` : ''}${seule ? '' : '&changer=1'}`, erreur === 'serveur');
  try {
    if (!origineAcceptee(req)) return retour('origine');
    const f = await req.formData();
    const choisie = f.get('formule');
    seule = f.get('seule') === '1';
    if (!estFormule(choisie)) return retour('formule');
    const fo = choisie;
    formule = fo;
    if (f.get('cgv') !== 'on') return retour('cgv');
    if (f.get('renonciation') !== 'on') return retour('renonciation');
    if (!stripeConfigure()) return retour('config');
    const troisFois = f.get('mode') === '3x' && paiement3FoisActif();

    const { utilisateur, deja } = await utilisateurEtAcces();
    if (!utilisateur) return reponseFormulaire(req, `/connexion?suite=${encodeURIComponent(`/paiement?formule=${formule}`)}`);

    const prix = montantAPayer(fo, deja);
    if (!prix) return retour('deja');
    const places = placesParMois(fo);
    if (places !== null && (await venduesCeMois(fo)) >= places) return retour('complet');

    const def = FORMULES[fo];
    const site = await urlSite();
    const montee = prix.deductionCentimes > 0;
    const metadata = { app: MARQUEUR_APP, user_id: utilisateur.id, formule: fo, montee: montee ? 'oui' : 'non', renonciation_le: new Date().toISOString() };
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
    if (!session.url) return retour('serveur');
    return reponseFormulaire(req, session.url);
  } catch (e) {
    await journaliser('paiement', e);
    return retour('serveur');
  }
}
