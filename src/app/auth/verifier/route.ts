import { type NextRequest } from 'next/server';
import { consommerJetonEmail } from '@/lib/auth/session';
import { redirectionInterne } from '@/lib/redirection';

/** Lien de confirmation d'adresse reçu dans l'e-mail de bienvenue. */
export async function GET(req: NextRequest) {
  const jeton = req.nextUrl.searchParams.get('jeton') ?? '';
  const ok = !!jeton && !!(await consommerJetonEmail(jeton, 'verification'));
  return redirectionInterne(ok ? '/app' : '/connexion?erreur=lien');
}
