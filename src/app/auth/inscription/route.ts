import { type NextRequest } from 'next/server';
import { creerJetonEmail, creerUtilisateur, ouvrirSession } from '@/lib/auth/session';
import { urlSite } from '@/lib/config';
import { emails, envoyerEmail } from '@/lib/email';
import { journaliser } from '@/lib/journal';
import { origineAcceptee, redirectionInterne } from '@/lib/redirection';

/** Inscription par formulaire HTML classique (même raison que /auth/connexion). */
export async function POST(req: NextRequest) {
  let formule = '';
  const retour = (erreur: string) => redirectionInterne(`/inscription?erreur=${erreur}${formule ? `&formule=${formule}` : ''}`, 303);
  try {
    if (!origineAcceptee(req)) return retour('origine');
    const f = await req.formData();
    const t = (k: string) => String(f.get(k) ?? '').trim();
    formule = /^[a-z]+$/.test(t('formule')) ? t('formule') : '';
    const prenom = t('prenom').slice(0, 100), nom = t('nom').slice(0, 100), email = t('email');
    const motDePasse = String(f.get('motDePasse') ?? '');
    if (!prenom || !email) return retour('incomplet');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) return retour('email');
    if (motDePasse.length < 8 || motDePasse.length > 200) return retour('motdepasse');
    const r = await creerUtilisateur({ email, motDePasse, prenom, nom });
    if (!r.ok) return retour('existe');
    await ouvrirSession(r.id);
    try {
      const m = emails.bienvenue(prenom, `${await urlSite()}/auth/verifier?jeton=${await creerJetonEmail(r.id, 'verification')}`);
      await envoyerEmail(email, m.sujet, m.texte);
    } catch (e) {
      await journaliser('e-mail de bienvenue', e);
    }
    return redirectionInterne(formule ? `/paiement?formule=${formule}` : '/paiement', 303);
  } catch (e) {
    await journaliser('inscription', e);
    return retour('serveur');
  }
}
