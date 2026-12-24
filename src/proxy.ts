import { NextResponse, type NextRequest } from 'next/server';
import { originePublique } from '@/lib/redirection';

/**
 * Renvoie vers la connexion quand aucun cookie de session n'est présent sur l'espace client.
 * La vraie vérification (session en base, accès payé) est faite par chaque page.
 */
export function proxy(request: NextRequest) {
  if (!process.env.DATABASE_URL) return NextResponse.next(); // mode démo
  if (!request.cookies.has('pg_session')) {
    // Derrière o2switch, l'hôte vu ici peut être l'hôte interne : on repart de l'adresse publique.
    const dest = new URL('/connexion', originePublique(request));
    dest.searchParams.set('suite', request.nextUrl.pathname);
    return NextResponse.redirect(dest);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/app/:path*', '/paiement/:path*'] };
