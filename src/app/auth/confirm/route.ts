import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { cheminSur } from '@/lib/redirection';
import { supabaseServeur } from '@/lib/supabase/server';

/** Lien reçu par e-mail (confirmation d'inscription, mot de passe oublié). */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const suite = cheminSur(p.get('suite'));
  const supabase = await supabaseServeur();
  const tokenHash = p.get('token_hash');
  const type = p.get('type') as EmailOtpType | null;
  const code = p.get('code');
  let ok = false;
  if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  else if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  const dest = req.nextUrl.clone();
  dest.search = '';
  dest.pathname = ok ? suite : '/connexion';
  if (!ok) dest.searchParams.set('erreur', 'lien');
  return NextResponse.redirect(dest);
}
