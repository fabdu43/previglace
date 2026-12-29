import type { Metadata } from 'next';
import './globals.css';
import { SurveillanceErreurs } from '@/components/SurveillanceErreurs';

// Rendu à la demande : l'état (compte, accès, mode démo) dépend du serveur au moment de la requête.
export const dynamic = 'force-dynamic';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://previglace.fr').replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'PréviGlace : prévisionnel et business plan pour glacier',
  description: 'Logiciel de prévisionnel et de business plan pour glacier et vendeur de glace, avec dossier banque en PDF.',
  // Pages privées : pas d'indexation par défaut ; l'accueil, le diagnostic et les CGV l'autorisent.
  robots: { index: false, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body><SurveillanceErreurs />{children}</body>
    </html>
  );
}
