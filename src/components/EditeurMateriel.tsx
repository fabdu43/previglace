'use client';
import { useState } from 'react';
import { ListeNombre } from '@/components/ListeNombre';
import { PRIX_MATERIEL } from '@/lib/listes';
import { MATERIELS, ORDRE_MATERIEL, savARenseigner, totalMateriel, type CleMateriel, type LigneMateriel } from '@/lib/materiel';

const euro = (v: number) => `${v.toLocaleString('fr-FR')} €`;

/** Liste du matériel : cocher, puis pour chaque matériel nombre, neuf ou occasion, prix, SAV. */
export function EditeurMateriel({ initial, valider }: { initial: LigneMateriel[]; valider: (l: LigneMateriel[]) => void }) {
  const [lignes, setLignes] = useState<LigneMateriel[]>(initial);
  const [manque, setManque] = useState(false);
  const [prixInvalides, setPrixInvalides] = useState<Set<CleMateriel>>(new Set());
  const marquer = (c: CleMateriel, invalide: boolean) => setPrixInvalides((s) => { const n = new Set(s); if (invalide) n.add(c); else n.delete(c); return n; });
  const aPreciser = savARenseigner(lignes);
  const coche = (c: CleMateriel) => lignes.some((x) => x.cle === c);
  const maj = (c: CleMateriel, m: Partial<LigneMateriel>) => setLignes((l) => l.map((x) => (x.cle === c ? { ...x, ...m } : x)));
  const basculer = (c: CleMateriel) =>
    setLignes((l) => (coche(c)
      ? l.filter((x) => x.cle !== c)
      : ORDRE_MATERIEL.flatMap((k) => (k === c ? [{ cle: c, nombre: MATERIELS[c].nombreDefaut, etat: 'neuf' as const, prixUnitaire: MATERIELS[c].prixDefaut, sav: null }] : l.filter((x) => x.cle === k)))));

  return (
    <div className="grid" style={{ gap: 10 }}>
      {ORDRE_MATERIEL.map((c) => {
        const x = lignes.find((y) => y.cle === c);
        const def = MATERIELS[c];
        return (
          <div key={c} className={`materiel ${x ? 'on' : ''}`}>
            <label className="row" style={{ gap: 8, fontWeight: 600, cursor: 'pointer' }}>
              <input type="checkbox" checked={!!x} onChange={() => basculer(c)} style={{ width: 'auto' }} />
              {def.libelle}
            </label>
            {x && (
              <div className="row" style={{ gap: 8, marginTop: 8 }}>
                <select className="liste" aria-label={`Nombre : ${def.libelle}`} value={x.nombre} onChange={(e) => maj(c, { nombre: Number(e.target.value) })} style={{ minWidth: 0 }}>
                  {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>{n} {n > 1 ? 'exemplaires' : 'exemplaire'}</option>)}
                </select>
                <select className="liste" aria-label={`État : ${def.libelle}`} value={x.etat} onChange={(e) => maj(c, { etat: e.target.value as 'neuf' | 'occasion' })} style={{ minWidth: 0 }}>
                  <option value="neuf">Neuf</option>
                  <option value="occasion">D’occasion</option>
                </select>
                <ListeNombre valeur={x.prixUnitaire} valeurs={PRIX_MATERIEL} onChange={(v) => { marquer(c, false); maj(c, { prixUnitaire: v }); }} onInvalide={() => marquer(c, true)} format={(v) => `${euro(v)}${x.nombre > 1 ? ' pièce' : ''}`} max={150_000} />
                {def.type && def.type !== 'vehicule' && x.etat === 'occasion' && (
                  <label className="small row" style={{ gap: 4 }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={!!x.revision} onChange={(e) => maj(c, { revision: e.target.checked })} />
                    Révision faite ou prévue avant l’achat (avec facture)
                  </label>
                )}
                {def.type && def.type !== 'vehicule' && (
                  <select className="liste" aria-label={`SAV : ${def.libelle}`} aria-invalid={manque && x.sav === null} value={x.sav === null ? '' : x.sav ? 'oui' : 'non'} onChange={(e) => maj(c, { sav: e.target.value === '' ? null : e.target.value === 'oui' })} style={{ minWidth: 0, borderColor: manque && x.sav === null ? 'var(--berry)' : undefined }}>
                    <option value="">SAV : à préciser</option>
                    <option value="oui">Je sais qui le répare</option>
                    <option value="non">Pas encore de SAV</option>
                  </select>
                )}
              </div>
            )}
          </div>
        );
      })}
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>Total matériel : <b>{euro(totalMateriel(lignes))}</b> HT</span>
        <button type="button" className="btn" disabled={lignes.some((x) => prixInvalides.has(x.cle))} onClick={() => { if (aPreciser.length) setManque(true); else valider(lignes); }}>Valider mon matériel</button>
      </div>
      {manque && aPreciser.length > 0 && (
        <p className="small" role="alert" style={{ color: 'var(--berry)', margin: 0 }}>
          Dis pour chaque machine si tu sais qui la répare : {aPreciser.map((x) => MATERIELS[x.cle].libelle.toLowerCase()).join(', ')}.
        </p>
      )}
    </div>
  );
}
