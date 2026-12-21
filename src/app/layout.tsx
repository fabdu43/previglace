import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PréviGlace : ton dossier banque de glacier',
  description: 'Prévisionnel, business plan et dossier banque pour les projets de glacier, construits avec les vrais chiffres du métier.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
