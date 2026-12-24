/**
 * Configuration lue dans les variables d'environnement.
 * Sans base de données configurée, l'application tourne en « mode démo » : pas de compte,
 * le projet d'exemple est gardé dans le navigateur.
 */
export const modeDemo = !process.env.DATABASE_URL;

/** Adresse publique du site, pour les liens dans les e-mails et les retours de paiement. */
export async function urlSite(): Promise<string> {
  const env = process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (env) return env.replace(/\/$/, '');
  const { headers } = await import('next/headers');
  const h = await headers();
  const hote = h.get('x-forwarded-host')?.split(',')[0].trim() ?? h.get('host') ?? 'localhost:3000';
  if (hote.includes('o2switch')) return 'https://previglace.fr'; // hôte interne du serveur
  return `${h.get('x-forwarded-proto') ?? (hote.startsWith('localhost') ? 'http' : 'https')}://${hote}`;
}

export async function ipClient(): Promise<string> {
  const { headers } = await import('next/headers');
  const h = await headers();
  return (h.get('x-forwarded-for')?.split(',')[0] ?? h.get('x-real-ip') ?? '').trim().slice(0, 64);
}
