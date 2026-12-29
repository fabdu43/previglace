import { NextResponse, type NextRequest } from 'next/server';
import { originePublique } from '@/lib/redirection';

/**
 * 1. Page d'une ancienne version du site restée ouverte : ses boutons envoient encore une « server action »
 *    (en-tête next-action) que le site n'a plus. Au lieu de l'écran « This page couldn't load »,
 *    la demande est traitée par /auth/ancienne-action (voir ce fichier).
 * 2. Renvoie vers la connexion quand aucun cookie de session n'est présent sur l'espace client.
 *    La vraie vérification (session en base, accès payé) est faite par chaque page.
 */
export function proxy(request: NextRequest) {
  if (request.method === 'POST' && request.headers.has('next-action')) {
    const cible = new URL('/auth/ancienne-action', request.url);
    const entetes = new Headers(request.headers);
    entetes.set('x-chemin', request.nextUrl.pathname + request.nextUrl.search);
    entetes.delete('next-action');
    return NextResponse.rewrite(cible, { request: { headers: entetes } });
  }
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith('/app') && !pathname.startsWith('/paiement')) return NextResponse.next();
  if (!process.env.DATABASE_URL) return NextResponse.next(); // mode démo
  if (!request.cookies.has('pg_session')) {
    // Derrière o2switch, l'hôte vu ici peut être l'hôte interne : on repart de l'adresse publique.
    const dest = new URL('/connexion', originePublique(request));
    dest.searchParams.set('suite', request.nextUrl.pathname);
    return NextResponse.redirect(dest);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/|api/|auth/|favicon|.*\\.(?:png|jpg|svg|ico|webp|txt|xml)$).*)'] };
