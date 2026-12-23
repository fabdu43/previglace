/**
 * Configuration lue dans les variables d'environnement.
 * Sans Supabase configuré, l'application tourne en « mode démo » : pas de compte,
 * le projet d'exemple est gardé dans le navigateur.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
export const modeDemo = !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY;

/** Adresse publique du site, pour les liens dans les e-mails et les retours de paiement. */
export function urlSite(req?: Request): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, '');
  if (req) return new URL(req.url).origin;
  return 'http://localhost:3000';
}
