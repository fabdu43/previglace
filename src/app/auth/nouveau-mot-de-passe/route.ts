import { type NextRequest } from 'next/server';
import { changerMotDePasse, consommerJetonEmail, ouvrirSession } from '@/lib/auth/session';
import { journaliser } from '@/lib/journal';
import { origineAcceptee, reponseFormulaire } from '@/lib/redirection';

/** Nouveau mot de passe depuis le lien reçu par e-mail (route classique, voir /auth/connexion). */
export async function POST(req: NextRequest) {
  let jeton = '';
  const retour = (erreur: string) => reponseFormulaire(req, `/nouveau-mot-de-passe?jeton=${encodeURIComponent(jeton)}&erreur=${erreur}`, erreur === 'serveur');
  try {
    if (!origineAcceptee(req)) return retour('origine');
    const f = await req.formData();
    jeton = String(f.get('jeton') ?? '').slice(0, 200);
    const motDePasse = String(f.get('motDePasse') ?? '');
    if (motDePasse.length < 8 || motDePasse.length > 200) return retour('motdepasse');
    const id = await consommerJetonEmail(jeton, 'reinitialisation');
    // Lien déjà utilisé (y compris par un envoi répété après une coupure réseau) : le mot de passe a pu
    // être changé, la page de connexion le dit.
    if (!id) return reponseFormulaire(req, '/connexion?erreur=lien');
    await changerMotDePasse(id, motDePasse);
    await ouvrirSession(id);
    return reponseFormulaire(req, '/app');
  } catch (e) {
    await journaliser('nouveau mot de passe', e);
    return retour('serveur');
  }
}
