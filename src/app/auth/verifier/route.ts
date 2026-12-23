import { NextResponse, type NextRequest } from 'next/server';
import { consommerJetonEmail } from '@/lib/auth/session';

/** Lien de confirmation d'adresse reçu dans l'e-mail de bienvenue. */
export async function GET(req: NextRequest) {
  const jeton = req.nextUrl.searchParams.get('jeton') ?? '';
  const ok = !!jeton && !!(await consommerJetonEmail(jeton, 'verification'));
  const dest = req.nextUrl.clone();
  dest.search = '';
  dest.pathname = '/app';
  if (!ok) {
    dest.pathname = '/connexion';
    dest.searchParams.set('erreur', 'lien');
  }
  return NextResponse.redirect(dest);
}
