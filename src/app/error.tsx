'use client';
import { useEffect } from 'react';
import { signalerErreur } from '@/lib/signalerErreur';

/** Page d'erreur en français (remplace « This page couldn't load » de Next). */
export default function Erreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); signalerErreur(error, `page d’erreur${error.digest ? ` (${error.digest})` : ''} : `); }, [error]);
  return (
    <main className="wrap" style={{ padding: '48px 20px', maxWidth: 560 }}>
      <h1>Oups, la page n’a pas pu s’afficher</h1>
      <p>Le site vient peut-être d’être mis à jour. Recharge la page : tes données sont enregistrées.</p>
      <div className="row">
        <button type="button" className="btn" onClick={() => window.location.reload()}>Recharger la page</button>
        <button type="button" className="btn sec" onClick={() => reset()}>Réessayer</button>
        <a className="btn sec" href="/">Revenir à l’accueil</a>
      </div>
      {error.digest && <p className="small mut" style={{ marginTop: 16 }}>Référence de l’erreur : {error.digest}</p>}
    </main>
  );
}
