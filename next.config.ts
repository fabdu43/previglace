import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Sortie autonome (dossier .next/standalone) : facile à faire tourner avec Node sur un serveur existant.
  output: 'standalone',
  // Identifiant de version : une page restée ouverte sur une ancienne version se recharge
  // d'elle-même au lieu d'échouer (« This page couldn't load »).
  deploymentId: process.env.DEPLOYMENT_ID || undefined,
};

export default nextConfig;
