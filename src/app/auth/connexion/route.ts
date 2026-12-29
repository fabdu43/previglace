import { type NextRequest } from 'next/server';
import { authentifier, ouvrirSession } from '@/lib/auth/session';
import { ipClient } from '@/lib/config';
import { journaliser } from '@/lib/journal';
import { cheminSur, origineAcceptee, reponseFormulaire } from '@/lib/redirection';

/**
 * Connexion par une route classique (plus de « server action », voir useEnvoi).
 * Pannes reproduites le 29/12 sur l'ancienne version (server action) :
 * - 27/12 : connexion réussie, puis une erreur en affichant /app DANS la réponse de l'action
 *   → écran « This page couldn't load ». Ici, /app est chargé ensuite par une vraie navigation.
 * - 29/12 : envoi perdu sur le réseau du téléphone (aucun POST reçu) → même écran.
 *   Ici, useEnvoi renvoie tout seul tant que le réseau ou le serveur ne répond pas.
 */
export async function POST(req: NextRequest) {
  let suite = '/app';
  const retour = (erreur: string) => reponseFormulaire(req, `/connexion?erreur=${erreur}${suite !== '/app' ? `&suite=${encodeURIComponent(suite)}` : ''}`, erreur === 'serveur');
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
    return reponseFormulaire(req, suite);
  } catch (e) {
    console.error('Connexion impossible', e);
    await journaliser('connexion', e);
    return retour('serveur');
  }
}
