import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config';

/** Client Supabase côté serveur, au nom de l'utilisateur connecté (règles de sécurité appliquées). */
export async function supabaseServeur() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (aEcrire) => {
        try {
          for (const { name, value, options } of aEcrire) store.set(name, value, options);
        } catch {
          // Appelé depuis un composant serveur : le proxy se charge de rafraîchir la session.
        }
      },
    },
  });
}

/**
 * Client administrateur (clé secrète), qui contourne les règles de sécurité.
 * Réservé au webhook Stripe pour écrire les droits d'accès. Jamais côté navigateur.
 */
export function supabaseAdmin() {
  const cle = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !cle) throw new Error('SUPABASE_SECRET_KEY manquante');
  return createClient(SUPABASE_URL, cle, { auth: { persistSession: false, autoRefreshToken: false } });
}
