import { type NextRequest } from 'next/server';
import { creerJetonEmail, idParEmail } from '@/lib/auth/session';
import { urlSite } from '@/lib/config';
import { emails, envoyerEmail } from '@/lib/email';
import { journaliser } from '@/lib/journal';
import { origineAcceptee, reponseFormulaire } from '@/lib/redirection';

/** Demande de lien de réinitialisation (route classique, voir /auth/connexion). */
export async function POST(req: NextRequest) {
  try {
    if (!origineAcceptee(req)) return reponseFormulaire(req, '/mot-de-passe-oublie?erreur=origine');
    const email = String((await req.formData()).get('email') ?? '').trim();
    const id = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 255 ? await idParEmail(email) : null;
    if (id) {
      const m = emails.reinitialisation(`${await urlSite()}/nouveau-mot-de-passe?jeton=${await creerJetonEmail(id, 'reinitialisation')}`);
      try {
        await envoyerEmail(email, m.sujet, m.texte);
      } catch (e) {
        await journaliser('e-mail de réinitialisation', e);
      }
    }
    // Même réponse que l'adresse existe ou non, pour ne pas révéler qui est client.
    return reponseFormulaire(req, '/mot-de-passe-oublie?info=envoye');
  } catch (e) {
    await journaliser('mot de passe oublié', e);
    return reponseFormulaire(req, '/mot-de-passe-oublie?erreur=serveur', true);
  }
}
