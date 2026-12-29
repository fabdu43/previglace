'use client';
import { useEffect } from 'react';
import { signalerErreur } from '@/lib/signalerErreur';

/** Dernier recours, si la mise en page elle-même ne peut pas s'afficher. */
export default function ErreurGlobale({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { signalerErreur(error, `erreur globale${error.digest ? ` (${error.digest})` : ''} : `); }, [error]);
  return (
    <html lang="fr">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '48px 20px', maxWidth: 560, margin: '0 auto', color: '#3b2418' }}>
        <h1>Oups, la page n’a pas pu s’afficher</h1>
        <p>Le site vient peut-être d’être mis à jour. Recharge la page : tes données sont enregistrées.</p>
        <p>
          <button type="button" onClick={() => window.location.reload()} style={{ padding: '10px 16px', borderRadius: 10, border: 0, background: '#3b2418', color: '#fff', fontWeight: 600 }}>Recharger la page</button>{' '}
          <a href="/">Revenir à l’accueil</a>
        </p>
        {error.digest && <p style={{ fontSize: 13, color: '#8a7266' }}>Référence de l’erreur : {error.digest}</p>}
      </body>
    </html>
  );
}
