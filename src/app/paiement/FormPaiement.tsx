'use client';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Message } from '@/components/Cadre';
import { payer, type EtatPaiement } from './actions';

const eur = (v: number) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: v % 1 ? 2 : 0 });

export function FormPaiement({ prix, troisFoisPossible }: { prix: number | null; troisFoisPossible: boolean }) {
  const [etat, action, enCours] = useActionState(payer, {} as EtatPaiement);
  const [mode, setMode] = useState<'1x' | '3x'>('1x');
  return (
    <form action={action} className="grid" style={{ gap: 14 }}>
      <Message {...etat} />
      <input type="hidden" name="mode" value={mode} />
      {troisFoisPossible && (
        <div className="seg" role="group" aria-label="Mode de paiement">
          <button type="button" aria-pressed={mode === '1x'} onClick={() => setMode('1x')}>En 1 fois</button>
          <button type="button" aria-pressed={mode === '3x'} onClick={() => setMode('3x')}>En 3 fois sans frais</button>
        </div>
      )}
      {prix && (
        <p style={{ font: '800 34px Outfit, sans-serif', margin: 0 }}>
          {mode === '3x' ? <>3 × {eur(Math.round((prix / 3) * 100) / 100)} <span className="small mut">TTC, un prélèvement par mois</span></> : <>{eur(prix)} <span className="small mut">TTC</span></>}
        </p>
      )}
      <label className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
        <input type="checkbox" name="cgv" style={{ width: 'auto', marginTop: 3 }} required />
        <span>J’ai lu et j’accepte les <Link href="/cgv" target="_blank">conditions générales de vente</Link>.</span>
      </label>
      <label className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
        <input type="checkbox" name="renonciation" style={{ width: 'auto', marginTop: 3 }} required />
        <span>Je demande l’accès immédiat au logiciel et je reconnais perdre mon droit de rétractation de 14 jours dès que l’accès commence (article L221-28 du Code de la consommation).</span>
      </label>
      <button className="btn" type="submit" disabled={enCours}>{enCours ? 'Redirection vers le paiement sécurisé…' : 'Payer et accéder à mon espace'}</button>
      <p className="small mut">Paiement sécurisé par Stripe. Facture envoyée par e-mail.</p>
    </form>
  );
}
