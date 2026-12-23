import type { MetadataRoute } from 'next';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://previglace.fr').replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/app', '/paiement', '/api/', '/auth/'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
