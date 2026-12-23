'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { urlSite } from '@/lib/config';
import { cheminSur } from '@/lib/redirection';
import { supabaseServeur } from '@/lib/supabase/server';

export type EtatFormulaire = { erreur?: string; info?: string };

const texte = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

async function origine() {
  const h = await headers();
  const hote = h.get('x-forwarded-host') ?? h.get('host');
  const proto = h.get('x-forwarded-proto') ?? 'https';
  return process.env.NEXT_PUBLIC_SITE_URL ? urlSite() : hote ? `${proto}://${hote}` : urlSite();
}

export async function inscrire(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const prenom = texte(f, 'prenom'), nom = texte(f, 'nom'), email = texte(f, 'email');
  const motDePasse = String(f.get('motDePasse') ?? '');
  if (!prenom || !email) return { erreur: 'Indique au moins ton prénom et ton e-mail.' };
  if (motDePasse.length < 8) return { erreur: 'Choisis un mot de passe d’au moins 8 caractères.' };
  const supabase = await supabaseServeur();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: motDePasse,
    options: { data: { prenom, nom }, emailRedirectTo: `${await origine()}/auth/confirm?suite=/paiement` },
  });
  if (error) return { erreur: traduire(error.message) };
  if (!data.session) redirect('/verifier-email');
  redirect('/paiement');
}

export async function connecter(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const supabase = await supabaseServeur();
  const { error } = await supabase.auth.signInWithPassword({ email: texte(f, 'email'), password: String(f.get('motDePasse') ?? '') });
  if (error) return { erreur: 'E-mail ou mot de passe incorrect.' };
  redirect(cheminSur(f.get('suite')));
}

export async function motDePasseOublie(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const supabase = await supabaseServeur();
  await supabase.auth.resetPasswordForEmail(texte(f, 'email'), { redirectTo: `${await origine()}/auth/confirm?suite=/nouveau-mot-de-passe` });
  // Même réponse que l'adresse existe ou non, pour ne pas révéler qui est client.
  return { info: 'Si un compte existe avec cette adresse, tu vas recevoir un e-mail pour choisir un nouveau mot de passe.' };
}

export async function nouveauMotDePasse(_: EtatFormulaire, f: FormData): Promise<EtatFormulaire> {
  const motDePasse = String(f.get('motDePasse') ?? '');
  if (motDePasse.length < 8) return { erreur: 'Choisis un mot de passe d’au moins 8 caractères.' };
  const supabase = await supabaseServeur();
  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  if (error) return { erreur: 'Le lien a expiré. Redemande un e-mail de réinitialisation.' };
  redirect('/app');
}

export async function deconnecter() {
  const supabase = await supabaseServeur();
  await supabase.auth.signOut();
  redirect('/');
}

function traduire(message: string): string {
  if (/already registered|already exists/i.test(message)) return 'Un compte existe déjà avec cet e-mail. Connecte-toi.';
  if (/password/i.test(message)) return 'Mot de passe trop faible : mélange lettres, chiffres et au moins 8 caractères.';
  if (/email/i.test(message)) return 'Adresse e-mail invalide.';
  return 'Inscription impossible pour le moment, réessaie.';
}
