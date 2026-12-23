import Link from 'next/link';
import { euros, FORMULES, ORDRE, type Formule } from '@/lib/formules';

/** Les trois formules, en cartes. Utilisé sur l'accueil, le diagnostic et le paiement. */
export function CartesFormules({ lien, miseEnAvant = 'coaching', remiseMateriel }: { lien: (f: Formule) => string; miseEnAvant?: Formule; remiseMateriel?: string }) {
  return (
    <div className="grid g3" style={{ alignItems: 'stretch' }}>
      {ORDRE.map((id) => {
        const f = FORMULES[id];
        const avant = id === miseEnAvant;
        return (
          <div key={id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, borderColor: avant ? 'var(--berry)' : undefined, boxShadow: avant ? '0 0 0 2px color-mix(in srgb, var(--berry) 25%, transparent)' : undefined }}>
            {avant && <span className="tag" style={{ alignSelf: 'flex-start', background: 'var(--berryBg)' }}>Le plus choisi</span>}
            <h3 style={{ margin: 0 }}>{f.nom}</h3>
            <p style={{ font: '800 32px Outfit, sans-serif', margin: 0 }}>{euros(f.prixCentimes)} <span className="small mut">TTC</span></p>
            <p className="small mut" style={{ margin: 0 }}>{f.accroche}</p>
            <ul className="small" style={{ paddingLeft: 18, margin: '4px 0', flex: 1 }}>
              {f.inclus.map((x) => <li key={x}>{x}</li>)}
              {remiseMateriel && <li>{remiseMateriel}</li>}
            </ul>
            {f.visio && <p className="small mut" style={{ margin: 0 }}>Places limitées chaque mois.</p>}
            <Link className={`btn ${avant ? '' : 'sec'}`} href={lien(id)} style={{ justifyContent: 'center' }}>Choisir {f.nom}</Link>
          </div>
        );
      })}
    </div>
  );
}
