import { NextResponse, type NextRequest } from 'next/server';

/**
 * Renvoie vers la connexion quand aucun cookie de session n'est présent sur l'espace client.
 * La vraie vérification (session en base, accès payé) est faite par chaque page.
 */
export function proxy(request: NextRequest) {
  if (!process.env.DATABASE_URL) return NextResponse.next(); // mode démo
  if (!request.cookies.has('pg_session')) {
    const dest = request.nextUrl.clone();
    dest.search = '';
    dest.pathname = '/connexion';
    dest.searchParams.set('suite', request.nextUrl.pathname);
    return NextResponse.redirect(dest);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/app/:path*', '/paiement/:path*'] };
