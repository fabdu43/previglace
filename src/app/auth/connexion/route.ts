import { type NextRequest } from 'next/server';
import { authentifier, ouvrirSession } from '@/lib/auth/session';
import { ipClient } from '@/lib/config';
import { journaliser } from '@/lib/journal';
import { cheminSur, origineAcceptee, redirectionInterne } from '@/lib/redirection';

/**
 * Connexion par un formulaire HTML classique (pas une « server action »).
 * Le 27/12 et le 29/12, le navigateur a affiché « This page couldn't load » après l'envoi :
 * le 27, la connexion avait réussi et l'erreur est venue de la réponse jointe à la redirection ;
 * le 29, aucun POST n'est arrivé (plantage côté navigateur, cause non établie). Une action
 * périmée après une mise à jour est une autre cause possible. Un formulaire classique qui
 * répond par une redirection 303 évite ces trois cas.
 */
export async function POST(req: NextRequest) {
  let suite = '/app';
  const retour = (erreur: string) => redirectionInterne(`/connexion?erreur=${erreur}${suite !== '/app' ? `&suite=${encodeURIComponent(suite)}` : ''}`, 303);
  try {
    // Formulaire envoyé depuis un autre site : refusé.
    if (!origineAcceptee(req)) return retour('origine');
    const f = await req.formData();
    suite = cheminSur(f.get('suite'));
    const email = String(f.get('email') ?? '').trim();
    const motDePasse = String(f.get('motDePasse') ?? '');
    if (!email || !motDePasse) return retour('identifiants');
    const r = await authentifier(email, motDePasse, await ipClient());
    if (!r.ok) return retour(r.raison === 'bloque' ? 'bloque' : 'identifiants');
    await ouvrirSession(r.id);
    return redirectionInterne(suite, 303);
  } catch (e) {
    console.error('Connexion impossible', e);
    await journaliser('connexion', e);
    return retour('serveur');
  }
}
