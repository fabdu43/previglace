import { type NextRequest } from 'next/server';
import { authentifier, creerJetonEmail, creerUtilisateur, ouvrirSession } from '@/lib/auth/session';
import { ipClient, urlSite } from '@/lib/config';
import { emails, envoyerEmail } from '@/lib/email';
import { journaliser } from '@/lib/journal';
import { origineAcceptee, reponseFormulaire } from '@/lib/redirection';

/** Inscription par une route classique (mêmes raisons que /auth/connexion). */
export async function POST(req: NextRequest) {
  let formule = '';
  const retour = (erreur: string) => reponseFormulaire(req, `/inscription?erreur=${erreur}${formule ? `&formule=${formule}` : ''}`, erreur === 'serveur');
  const suite = () => reponseFormulaire(req, formule ? `/paiement?formule=${formule}` : '/paiement');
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
    if (!r.ok) {
      // Compte déjà créé avec le même mot de passe (par exemple un envoi répété quand le réseau a coupé) :
      // on connecte la personne au lieu de lui opposer une erreur.
      const c = await authentifier(email, motDePasse, await ipClient());
      if (!c.ok) return retour('existe');
      await ouvrirSession(c.id);
      return suite();
    }
    await ouvrirSession(r.id);
    try {
      const m = emails.bienvenue(prenom, `${await urlSite()}/auth/verifier?jeton=${await creerJetonEmail(r.id, 'verification')}`);
      await envoyerEmail(email, m.sujet, m.texte);
    } catch (e) {
      await journaliser('e-mail de bienvenue', e);
    }
    return suite();
  } catch (e) {
    await journaliser('inscription', e);
    return retour('serveur');
  }
}
