'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Message } from '@/components/Cadre';
import { euros, mensualite3Fois, type DefFormule, type Formule } from '@/lib/formules';
import { useEnvoi } from '@/lib/useEnvoi';

const ERREURS_PAIEMENT: Record<string, string> = {
  formule: 'Choisis une formule.',
  cgv: 'Coche l’acceptation des CGV pour continuer.',
  renonciation: 'Pour accéder tout de suite au logiciel, coche la demande d’accès immédiat.',
  config: 'Le paiement n’est pas encore configuré.',
  deja: 'Tu as déjà cette formule ou une formule supérieure.',
  complet: 'Plus de place ce mois-ci pour cette formule. Reviens le mois prochain, ou choisis la formule Dossier.',
};

export type OffrePaiement = DefFormule & { montantCentimes: number; deductionCentimes: number; placesRestantes: number | null };

export function FormPaiement({ offres, choixInitial, troisFoisPossible, seule = false, erreur }: { offres: OffrePaiement[]; choixInitial: Formule; troisFoisPossible: boolean; seule?: boolean; erreur?: string }) {
  const e = useEnvoi(ERREURS_PAIEMENT, { erreur });
  const enCours = e.occupe;
  const [formule, setFormule] = useState<Formule>(choixInitial);
  const [mode, setMode] = useState<'1x' | '3x'>('1x');
  const offre = offres.find((o) => o.id === formule) ?? offres[0];
  const complet = offre.placesRestantes === 0;

  return (
    <form method="post" action="/auth/paiement" className="grid" style={{ gap: 16 }} onSubmit={e.onSubmit}>
      <Message erreur={e.erreur} info={e.info} />
      <input type="hidden" name="seule" value={seule ? '1' : ''} />
      <input type="hidden" name="formule" value={formule} />
      <input type="hidden" name="mode" value={mode} />
      {!seule && <div className="grid g3" role="radiogroup" aria-label="Formule">
        {offres.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === formule} onClick={() => setFormule(o.id)} className="card"
            style={{ textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', borderColor: o.id === formule ? 'var(--berry)' : undefined, boxShadow: o.id === formule ? '0 0 0 2px color-mix(in srgb, var(--berry) 25%, transparent)' : undefined }}>
            <b>{o.nom}</b>
            <div style={{ font: '800 26px Outfit, sans-serif' }}>{euros(o.montantCentimes)}</div>
            {o.deductionCentimes > 0 && <div className="small mut">{euros(o.prixCentimes)} − {euros(o.deductionCentimes)} déjà payés</div>}
            <div className="small mut">{o.accroche}</div>
            {o.placesRestantes !== null && o.placesRestantes <= 3 && (
              <div className="small" style={{ color: 'var(--berry)', marginTop: 4 }}>{o.placesRestantes === 0 ? 'Complet ce mois-ci' : `Plus que ${o.placesRestantes} place${o.placesRestantes > 1 ? 's' : ''} ce mois-ci`}</div>
            )}
          </button>
        ))}
      </div>}
      <div className="card">
        {seule && <span className="small mut">Ta formule</span>}
        <h3 style={seule ? { marginTop: 2 } : undefined}>{offre.nom}</h3>
        {seule && offre.deductionCentimes > 0 && <p className="small mut" style={{ marginTop: 0 }}>{euros(offre.prixCentimes)} − {euros(offre.deductionCentimes)} déjà payés</p>}
        {seule && offre.placesRestantes !== null && offre.placesRestantes <= 3 && <p className="small" style={{ color: 'var(--berry)', marginTop: 0 }}>{offre.placesRestantes === 0 ? 'Complet ce mois-ci' : `Plus que ${offre.placesRestantes} place${offre.placesRestantes > 1 ? 's' : ''} ce mois-ci`}</p>}
        <ul className="small" style={{ paddingLeft: 18 }}>{offre.inclus.map((x) => <li key={x}>{x}</li>)}</ul>
        {troisFoisPossible && (
          <div className="seg" role="group" aria-label="Mode de paiement" style={{ marginBottom: 10 }}>
            <button type="button" aria-pressed={mode === '1x'} onClick={() => setMode('1x')}>En 1 fois</button>
            <button type="button" aria-pressed={mode === '3x'} onClick={() => setMode('3x')}>En 3 fois sans frais</button>
          </div>
        )}
        <p style={{ font: '800 30px Outfit, sans-serif', margin: '0 0 10px' }}>
          {mode === '3x' && troisFoisPossible ? <>3 × {euros(mensualite3Fois(offre.montantCentimes))} <span className="small mut">TTC, un prélèvement par mois</span></> : <>{euros(offre.montantCentimes)} <span className="small mut">TTC</span></>}
        </p>
        <label className="row small" style={{ gap: 8, alignItems: 'flex-start' }}>
          <input type="checkbox" name="cgv" style={{ width: 'auto', marginTop: 3 }} required />
          <span>J’ai lu et j’accepte les <Link href="/cgv" target="_blank">conditions générales de vente</Link>.</span>
        </label>
        <label className="row small" style={{ gap: 8, alignItems: 'flex-start', marginTop: 8 }}>
          <input type="checkbox" name="renonciation" style={{ width: 'auto', marginTop: 3 }} required />
          <span>Je demande l’accès immédiat au logiciel et je reconnais perdre mon droit de rétractation de 14 jours dès que l’accès commence (article L221-28 du Code de la consommation).</span>
        </label>
        <button className="btn" type="submit" disabled={enCours || complet} style={{ marginTop: 14 }}>
          {complet ? 'Complet ce mois-ci' : enCours ? 'Redirection vers le paiement sécurisé…' : 'Payer et accéder à mon espace'}
        </button>
        <p className="small mut">Paiement sécurisé par Stripe. Facture envoyée par e-mail.{seule && <> <Link href="/paiement?changer=1">Changer de formule</Link></>}</p>
      </div>
    </form>
  );
}
