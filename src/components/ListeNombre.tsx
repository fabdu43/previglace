'use client';
import { useState } from 'react';

const AUTRE = 'autre';

/**
 * Liste déroulante de valeurs chiffrées, avec « Autre montant… » pour saisir une valeur libre.
 * `format` affiche une valeur (ex. « 1 500 € »), `zero` remplace l'affichage de 0 (ex. « Aucun »).
 */
export function ListeNombre({ id, valeur, valeurs, onChange, onInvalide, format, zero, min = 0, max = 10_000_000 }: {
  id?: string;
  valeur: number;
  valeurs: number[];
  onChange: (v: number) => void;
  /** Appelé quand la saisie libre est vide ou hors bornes : le parent doit bloquer la validation. */
  onInvalide?: () => void;
  format: (v: number) => string;
  zero?: string;
  min?: number;
  max?: number;
}) {
  // Une valeur hors liste (saisie libre ou calculée) est ajoutée à la liste à sa place.
  const options = valeurs.includes(valeur) ? valeurs : [...valeurs, valeur].sort((a, b) => a - b);
  const [libre, setLibre] = useState(false);
  const [saisie, setSaisie] = useState('');
  const aff = (v: number) => (v === 0 && zero ? zero : format(v));
  const n = Number(saisie.replace(/\s/g, '').replace(',', '.'));
  const horsBornes = libre && saisie.trim() !== '' && !(Number.isFinite(n) && n >= min && n <= max);

  return (
    <div className="row" style={{ gap: 8 }}>
      <select id={id} className="liste" value={libre ? AUTRE : String(valeur)}
        onChange={(e) => {
          if (e.target.value === AUTRE) { setLibre(true); setSaisie(''); onInvalide?.(); return; }
          setLibre(false);
          onChange(Number(e.target.value));
        }}>
        {options.map((v) => <option key={v} value={String(v)}>{aff(v)}</option>)}
        <option value={AUTRE}>Autre montant…</option>
      </select>
      {libre && (
        <input inputMode="decimal" aria-label="Autre montant" placeholder="Ton chiffre" autoFocus value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value);
            const n = Number(e.target.value.replace(/\s/g, '').replace(',', '.'));
            if (e.target.value.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) onChange(n);
            else onInvalide?.();
          }} aria-invalid={horsBornes} style={{ width: 130, borderColor: horsBornes ? 'var(--berry)' : undefined }} />
      )}
      {horsBornes && <span className="small" role="alert" style={{ color: 'var(--berry)', flexBasis: '100%' }}>Entre {format(min)} et {format(max)}, s’il te plaît : cette valeur n’est pas enregistrée.</span>}
    </div>
  );
}
