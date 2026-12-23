import type { MetadataRoute } from 'next';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://previglace.fr').replace(/\/$/, '');

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE}/diagnostic`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE}/cgv`, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
