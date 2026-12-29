'use server';
import { redirect } from 'next/navigation';
import { authentifier, changerMotDePasse, consommerJetonEmail, creerJetonEmail, creerUtilisateur, fermerSession, idParEmail, ouvrirSession } from '@/lib/auth/session';
import { ipClient, urlSite } from '@/lib/config';
import { emails, envoyerEmail } from '@/lib/email';
import { cheminSur } from '@/lib/redirection';
import { journaliser } from '@/lib/journal';

export type EtatFormulaire = { erreur?: string; info?: string };

const texte = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 255;

export async function inscrire(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const prenom = texte(f, 'prenom').slice(0, 100), nom = texte(f, 'nom').slice(0, 100), email = texte(f, 'email');
  const motDePasse = String(f.get('motDePasse') ?? '');
  if (!prenom || !email) return { erreur: 'Indique au moins ton prénom et ton e-mail.' };
  if (!emailValide(email)) return { erreur: 'Adresse e-mail invalide.' };
  if (motDePasse.length < 8 || motDePasse.length > 200) return { erreur: 'Choisis un mot de passe d’au moins 8 caractères.' };
  const r = await creerUtilisateur({ email, motDePasse, prenom, nom });
  if (!r.ok) return { erreur: 'Un compte existe déjà avec cet e-mail. Connecte-toi.' };
  await ouvrirSession(r.id);
  try {
    const lien = `${await urlSite()}/auth/verifier?jeton=${await creerJetonEmail(r.id, 'verification')}`;
    const m = emails.bienvenue(prenom, lien);
    await envoyerEmail(email, m.sujet, m.texte);
  } catch (e) {
    console.error('E-mail de bienvenue non envoyé', e);
  }
  const formule = texte(f, 'formule');
  redirect(/^[a-z]+$/.test(formule) ? `/paiement?formule=${formule}` : '/paiement');
}

export async function connecter(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  try {
    const r = await authentifier(texte(f, 'email'), String(f.get('motDePasse') ?? ''), await ipClient());
    if (!r.ok) return { erreur: r.raison === 'bloque' ? 'Trop d’essais. Attends 15 minutes ou utilise « Mot de passe oublié ».' : 'E-mail ou mot de passe incorrect.' };
    await ouvrirSession(r.id);
  } catch (e) {
    // Une panne passagère (base de données) affiche un message au lieu d'une page d'erreur.
    console.error('Connexion impossible', e);
    await journaliser('connexion', e);
    return { erreur: 'Le serveur n’a pas répondu. Réessaie dans quelques secondes.' };
  }
  redirect(cheminSur(f.get('suite')));
}

export async function motDePasseOublie(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const email = texte(f, 'email');
  const id = emailValide(email) ? await idParEmail(email) : null;
  if (id) {
    const m = emails.reinitialisation(`${await urlSite()}/nouveau-mot-de-passe?jeton=${await creerJetonEmail(id, 'reinitialisation')}`);
    try {
      await envoyerEmail(email, m.sujet, m.texte);
    } catch (e) {
      console.error('E-mail de réinitialisation non envoyé', e);
    }
  }
  // Même réponse que l'adresse existe ou non, pour ne pas révéler qui est client.
  return { info: 'Si un compte existe avec cette adresse, tu vas recevoir un e-mail pour choisir un nouveau mot de passe.' };
}

export async function nouveauMotDePasse(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const motDePasse = String(f.get('motDePasse') ?? '');
  if (motDePasse.length < 8 || motDePasse.length > 200) return { erreur: 'Choisis un mot de passe d’au moins 8 caractères.' };
  const id = await consommerJetonEmail(String(f.get('jeton') ?? ''), 'reinitialisation');
  if (!id) return { erreur: 'Le lien a expiré. Redemande un e-mail de réinitialisation.' };
  await changerMotDePasse(id, motDePasse);
  await ouvrirSession(id);
  redirect('/app');
}

export async function deconnecter() {
  await fermerSession();
  redirect('/');
}
