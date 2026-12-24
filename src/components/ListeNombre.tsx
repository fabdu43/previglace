'use client';
import { useState } from 'react';

const AUTRE = 'autre';

/**
 * Liste déroulante de valeurs chiffrées, avec « Autre montant… » pour saisir une valeur libre.
 * `format` affiche une valeur (ex. « 1 500 € »), `zero` remplace l'affichage de 0 (ex. « Aucun »).
 */
export function ListeNombre({ id, valeur, valeurs, onChange, format, zero, min = 0, max = 10_000_000 }: {
  id?: string;
  valeur: number;
  valeurs: number[];
  onChange: (v: number) => void;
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

  return (
    <div className="row" style={{ gap: 8 }}>
      <select id={id} className="liste" value={libre ? AUTRE : String(valeur)}
        onChange={(e) => {
          if (e.target.value === AUTRE) { setLibre(true); setSaisie(''); return; }
          setLibre(false);
          onChange(Number(e.target.value));
        }}>
        {options.map((v) => <option key={v} value={String(v)}>{aff(v)}</option>)}
        <option value={AUTRE}>Autre montant…</option>
      </select>
      {libre && (
        <input inputMode="decimal" aria-label="Autre montant" placeholder="Ton chiffre" autoFocus value={saisie} style={{ width: 130 }}
          onChange={(e) => {
            setSaisie(e.target.value);
            const n = Number(e.target.value.replace(/\s/g, '').replace(',', '.'));
            if (e.target.value.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) onChange(n);
          }} />
      )}
    </div>
  );
}
