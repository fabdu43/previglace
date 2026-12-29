import { type NextRequest } from 'next/server';
import { authentifier, ouvrirSession } from '@/lib/auth/session';
import { ipClient } from '@/lib/config';
import { journaliser } from '@/lib/journal';
import { cheminSur, originePublique, redirectionInterne } from '@/lib/redirection';

/**
 * Connexion par un formulaire HTML classique (pas une « server action »).
 * Une page de connexion restée ouverte dans le téléphone pendant une mise à jour du site
 * envoyait une action qui n'existait plus : Next répondait « Server Action unavailable »
 * et le navigateur affichait « This page couldn't load ». Cette adresse, elle, ne change jamais.
 */
export async function POST(req: NextRequest) {
  let suite = '/app';
  const retour = (erreur: string) => redirectionInterne(`/connexion?erreur=${erreur}${suite !== '/app' ? `&suite=${encodeURIComponent(suite)}` : ''}`, 303);
  try {
    // Formulaire envoyé depuis un autre site : refusé.
    const origine = req.headers.get('origin');
    if (origine && origine !== 'null' && origine !== originePublique(req) && !origine.endsWith('://previglace.fr') && !origine.endsWith('://www.previglace.fr')) return retour('origine');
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
