'use client';
import { basculerAction, type DiagnosticCoach, type Projet, type ResultatPrevisionnel } from '@/engine';
import { eur, keur } from '@/lib/format';

export function Coach({ projet, setProjet, r, d }: { projet: Projet; setProjet: (p: Projet) => void; r: ResultatPrevisionnel; d: DiagnosticCoach }) {
  const mois = r.mois.slice(0, 12);
  const nb = projet.actionsCoach.length;
  return (
    <div className="grid" style={{ gap: 20 }}>
      <div className="card">
        <h2>Coach : tes mois difficiles et comment les passer</h2>
        <p className="small mut">Ce que ta trésorerie gagne ou perd chaque mois, mensualités et rémunération comprises.</p>
        <div className="scroll">
          <div className="flux">
            {d.flux.map((v, i) => (
              <div key={i} className={v >= 0 ? 'p' : i === d.pireMois ? 'hot' : 'n'}>
                <span>{mois[i].libelle}</span>
                <b>{v >= 0 ? '+' : '−'}{(Math.abs(Math.round(v / 100)) / 10).toLocaleString('fr-FR')}k</b>
              </div>
            ))}
          </div>
        </div>
        <p style={{ marginTop: 14 }}>{d.explication}</p>
        {nb > 0 ? (
          <p>
            Avec {nb === 1 ? 'l’action retenue' : `les ${nb} actions retenues`}, ta trésorerie de fin d’année 1 passe de <b>{eur(d.tresorerieFinSansActions)}</b> à{' '}
            <b>{eur(d.tresorerieFinAvecActions)}</b>, soit {eur(d.tresorerieFinAvecActions - d.tresorerieFinSansActions)} de plus pour démarrer la saison suivante.
          </p>
        ) : d.periode ? (
          <p>Voici ce que je ferais à ta place, classé par effet sur ces mois-là :</p>
        ) : null}
      </div>
      <div className="grid g3">
        {d.propositions.map((p) => (
          <div key={p.action.id} className={`card sug ${p.retenue ? 'on' : ''}`}>
            <h3>{p.action.nom}</h3>
            <p className="small mut">{p.action.pourquoi}</p>
            <div className="fig">
              <div>CA par an<b>+{keur(p.caAnnuel)}</b></div>
              <div>Gain net par an<b>{p.gainNetAnnuel >= 0 ? '+' : ''}{keur(p.gainNetAnnuel)}</b></div>
              <div>À investir<b>{p.action.investissement ? keur(p.action.investissement) : 'rien'}</b></div>
            </div>
            <p className="small">
              {p.gainSurPeriode > 0 && <><b>+{eur(p.gainSurPeriode)}</b> de trésorerie sur tes mois difficiles. </>}
              <span className="mut">Mois concernés : {p.moisConcernes.length === 12 ? 'toute l’année' : p.moisConcernes.join(', ')}</span>
            </p>
            <p className="small mut">À prévoir : {p.action.prerequis}</p>
            <button className="btn sm" type="button" aria-pressed={p.retenue} onClick={() => setProjet(basculerAction(projet, p.action.id))}>
              {p.retenue ? 'Retirer du prévisionnel' : 'Ajouter au prévisionnel'}
            </button>
          </div>
        ))}
      </div>
      <p className="small mut">Les fourchettes de chaque action sont des valeurs d’exemple, à remplacer par les références de Fabien par type de point de vente et par région.</p>
    </div>
  );
}
