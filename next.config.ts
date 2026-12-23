import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Sortie autonome (dossier .next/standalone) : facile à faire tourner avec Node sur un serveur existant.
  output: 'standalone',
};

export default nextConfig;
