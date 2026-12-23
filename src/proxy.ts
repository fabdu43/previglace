import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

/** Rafraîchit la session Supabase à chaque navigation et protège l'espace client. */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !cle) return NextResponse.next(); // mode démo

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, cle, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (aEcrire) => {
        for (const { name, value } of aEcrire) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of aEcrire) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const connecte = !!data?.claims;
  const chemin = request.nextUrl.pathname;
  if (!connecte && (chemin.startsWith('/app') || chemin.startsWith('/paiement'))) {
    const dest = request.nextUrl.clone();
    dest.pathname = '/connexion';
    dest.searchParams.set('suite', chemin);
    return NextResponse.redirect(dest);
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
