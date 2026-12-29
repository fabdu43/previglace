'use client';
import { type Alerte, type CompteResultat, type Projet, type ResultatPrevisionnel, tresoreriePlusBasse, verdict } from '@/engine';
import { eur, keur, pct } from '@/lib/format';

type Maj = (fn: (p: Projet) => void) => void;

const COULEURS = ['#d8344d', '#e8a03a', '#0d6b4f', '#5b7fd6', '#9a6bd0', '#c2185b'];

export function couleurSource(projet: Projet, id: string) {
  if (id === 'coach') return '#6d4fc2';
  const i = projet.pointsDeVente.findIndex((p) => p.id === id);
  return COULEURS[i % COULEURS.length];
}

export function nomSource(projet: Projet, id: string) {
  return id === 'coach' ? 'Activités du coach' : projet.pointsDeVente.find((p) => p.id === id)?.nom ?? id;
}

export function ListeAlertes({ alertes }: { alertes: Alerte[] }) {
  return (
    <div>
      {alertes.map((a) => (
        <div key={a.code} className={`al ${a.gravite}`}>
          <span className="pastille" aria-hidden />
          <div><b>{a.titre}</b><span className="small">{a.detail}</span></div>
        </div>
      ))}
    </div>
  );
}

export function Graphique({ projet, r }: { projet: Projet; r: ResultatPrevisionnel }) {
  const mois = r.mois.slice(0, 12);
  const W = 860, H = 340, pl = 52, pr = 12, pt = 14, pb = 28;
  const iw = W - pl - pr, ih = H - pt - pb;
  const tres = mois.map((m) => m.tresorerieFin);
  const top = Math.max(...mois.map((m) => m.ca), ...tres, 1) * 1.08;
  const bot = Math.min(0, Math.min(...tres) * 1.15);
  const Y = (v: number) => pt + (ih * (top - v)) / (top - bot);
  const bw = iw / 12;
  const step = top > 120_000 ? 40_000 : top > 60_000 ? 20_000 : 10_000;
  const graduations: number[] = [];
  for (let v = Math.ceil(bot / step) * step; v <= top; v += step) graduations.push(v);
  const sources = Object.keys(mois[0].caParSource);
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Chiffre d’affaires et trésorerie, mois par mois, année 1">
        {graduations.map((v) => (
          <g key={v}>
            <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeWidth={v === 0 ? 2 : 1} />
            <text x={pl - 6} y={Y(v) + 4} textAnchor="end" fontSize="12" fill="var(--mut)">{v / 1000} k</text>
          </g>
        ))}
        {mois.map((m, i) => {
          let base = 0;
          const x = pl + i * bw + bw * 0.18, w = bw * 0.64;
          return (
            <g key={i}>
              {sources.map((s) => {
                const v = m.caParSource[s] ?? 0;
                if (v <= 0) return null;
                const y0 = base;
                base += v;
                return <rect key={s} x={x} y={Y(base)} width={w} height={Y(y0) - Y(base)} fill={couleurSource(projet, s)}><title>{`${nomSource(projet, s)} ${m.libelle} : ${eur(v)}`}</title></rect>;
              })}
              <text x={pl + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--mut)">{m.libelle}</text>
            </g>
          );
        })}
        <polyline points={tres.map((v, i) => `${pl + i * bw + bw / 2},${Y(v)}`).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
        {tres.map((v, i) => <circle key={i} cx={pl + i * bw + bw / 2} cy={Y(v)} r="4" fill={v < 0 ? 'var(--berry)' : 'var(--ink)'}><title>{`Trésorerie fin ${mois[i].libelle} : ${eur(v)}`}</title></circle>)}
      </svg>
      <figcaption className="legend">
        {sources.map((s) => <span key={s}><i style={{ background: couleurSource(projet, s) }} />{nomSource(projet, s)}</span>)}
        <span><i style={{ background: 'var(--ink)', height: 3 }} />Trésorerie fin de mois</span>
      </figcaption>
    </figure>
  );
}

function lignesCR(r: ResultatPrevisionnel): [string, keyof CompteResultat, boolean?][] {
  const reg = r.fiscal.regime;
  const franchise = r.fiscal.tva === 'franchise';
  const L: [string, keyof CompteResultat, boolean?][] = [
    [franchise ? 'Chiffre d’affaires (franchise de TVA)' : 'Chiffre d’affaires HT', 'ca'],
    ['Achats matière et emballages', 'matiere'],
    ['Marge brute', 'margeBrute', true],
    ['Charges externes (emplacements compris)', 'chargesExternes'],
    ['Salaires des employés, charges comprises', 'salaries'],
  ];
  if (reg === 'is') L.push(['Rémunération du dirigeant, charges comprises', 'remunerationDirigeant']);
  else L.push([reg === 'micro' ? 'Cotisations sociales de la micro-entreprise' : 'Cotisations sociales du dirigeant (estimation)', 'cotisationsDirigeant']);
  L.push(
    ['Frais d’établissement', 'fraisEtablissement'],
    ['Excédent brut d’exploitation', 'ebe', true],
    ['Amortissements', 'amortissements'],
    ['Intérêts d’emprunt', 'interets'],
  );
  if (reg === 'is') {
    L.push(['Impôt sur les sociétés', 'impot'], ['Résultat net', 'resultatNet', true], ['Capacité d’autofinancement', 'caf']);
  } else {
    L.push(
      ['Résultat (avant impôt sur le revenu personnel)', 'resultatNet', true],
      ['Capacité d’autofinancement', 'caf'],
      ['Prélèvements personnels du dirigeant', 'prelevements'],
      ['CAF après prélèvements', 'cafDisponible', true],
    );
  }
  L.push(['Annuités d’emprunt (capital + intérêts)', 'annuitesEmprunts']);
  return L;
}

export function TableauCR({ r }: { r: ResultatPrevisionnel }) {
  return (
    <table className="t">
      <thead><tr><th /><th>Année 1</th><th>Année 2</th><th>Année 3</th></tr></thead>
      <tbody>
        {lignesCR(r).map(([l, k, tot]) => (
          <tr key={k} className={tot ? 'tot' : ''}>
            <td>{l}</td>
            {r.annees.map((a) => <td key={a.annee} className={(a[k] as number) < 0 ? 'neg' : ''}>{eur(a[k] as number)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TableauPlan({ r }: { r: ResultatPrevisionnel }) {
  return (
    <table className="t">
      <tbody>
        {r.plan.emplois.map((e) => <tr key={e.libelle}><td>{e.libelle}</td><td>{eur(e.montant)}</td></tr>)}
        <tr className="tot"><td>Total des besoins</td><td>{eur(r.plan.totalBesoins)}</td></tr>
        {r.plan.ressources.map((e) => <tr key={e.libelle}><td>{e.libelle}</td><td>{eur(e.montant)}</td></tr>)}
        <tr className="tot"><td>Total des ressources</td><td>{eur(r.plan.totalRessources)}</td></tr>
        {r.prets.map((p) => <tr key={p.libelle}><td className="mut">Mensualité {p.libelle.toLowerCase()}</td><td className="mut">{eur(p.mensualite)}</td></tr>)}
      </tbody>
    </table>
  );
}

export function TableauTresorerie({ r }: { r: ResultatPrevisionnel }) {
  const m = r.mois.slice(0, 12);
  const reg = r.fiscal.regime;
  const assujetti = r.fiscal.tva === 'assujetti';
  type L = [string, (x: (typeof m)[number]) => number];
  const lignes: L[] = [
    [assujetti ? 'Ventes HT' : 'Ventes encaissées', (x) => x.ca],
    ...(assujetti ? [['TVA encaissée sur les ventes', (x) => x.tvaCollectee] as L] : []),
    ['Matière', (x) => -x.matiere],
    ['Charges externes', (x) => -x.chargesExternes],
    ...(assujetti ? [['TVA payée sur les achats et charges', (x) => -x.tvaDeductible] as L] : []),
    ['Salaires', (x) => -x.personnel],
    [reg === 'is' ? 'Rémunération dirigeant' : 'Prélèvements du dirigeant', (x) => -x.dirigeant],
    ...(reg !== 'is' ? [['Cotisations sociales du dirigeant', (x) => -x.cotisationsDirigeant] as L] : []),
    ...(assujetti ? [['TVA reversée à l’État', (x) => -x.tvaVersee] as L, ['Remboursement de TVA', (x) => x.tvaRemboursee] as L] : []),
    ...(reg === 'is' ? [['Impôt sur les sociétés', (x) => -x.isPaye] as L] : []),
    ['Emprunts (capital + intérêts)', (x) => -(x.interets + x.remboursementCapital)],
  ];
  const visibles = lignes.filter(([, f]) => m.some((x) => Math.abs(f(x)) >= 1));
  visibles.push(['Variation du mois', (x) => x.flux], ['Trésorerie fin de mois', (x) => x.tresorerieFin]);
  return (
    <table className="t">
      <thead><tr><th /><th>Départ</th>{m.map((x) => <th key={x.index}>{x.libelle}</th>)}</tr></thead>
      <tbody>
        {visibles.map(([l, f], k) => (
          <tr key={l} className={k >= visibles.length - 2 ? 'tot' : ''}>
            <td>{l}</td>
            <td>{k === visibles.length - 1 ? keur(r.plan.tresorerieInitiale) : ''}</td>
            {m.map((x) => <td key={x.index} className={f(x) < 0 && k >= visibles.length - 2 ? 'neg' : ''}>{keur(f(x))}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TableauBilan({ r }: { r: ResultatPrevisionnel }) {
  type B = ResultatPrevisionnel['bilans'][number];
  const L: [string, (b: B) => number, boolean?][] = [
    ['Immobilisations nettes', (b) => b.immobilisationsNettes],
    ['Dépôts de garantie', (b) => b.depotsGarantie],
    ['Stock', (b) => b.stock],
    ['TVA à récupérer', (b) => b.creanceTva],
    ['Trésorerie', (b) => b.tresorerie],
    ['Total actif', (b) => b.totalActif, true],
    ['Capitaux propres', (b) => b.capitauxPropres],
    ['Emprunts restant dus', (b) => b.dettesFinancieres],
    ['Impôt sur les sociétés à payer', (b) => b.detteFiscale],
    ['TVA due à l’État', (b) => b.detteTva],
    ['Découvert bancaire', (b) => b.decouvert],
    ['Total passif', (b) => b.totalPassif, true],
  ];
  const visibles = L.filter(([, f, t]) => t || r.bilans.some((b) => Math.abs(f(b)) >= 1));
  return (
    <table className="t">
      <thead><tr><th /><th>Fin année 1</th><th>Fin année 2</th><th>Fin année 3</th></tr></thead>
      <tbody>{visibles.map(([l, f, t]) => <tr key={l} className={t ? 'tot' : ''}><td>{l}</td>{r.bilans.map((b) => <td key={b.annee}>{eur(f(b))}</td>)}</tr>)}</tbody>
    </table>
  );
}

export function Previsionnel({ projet, maj, r, alertes }: { projet: Projet; maj: Maj; r: ResultatPrevisionnel; alertes: Alerte[] }) {
  const a1 = r.annees[0];
  const bas = tresoreriePlusBasse(r);
  const { titre, ton } = verdict(r, alertes);
  return (
    <div className="grid" style={{ gap: 20 }}>
      <div className="row">
        <h2 style={{ margin: 0, color: ton === 'negatif' ? 'var(--berry)' : undefined }}>{titre}</h2>
        <span className="spacer" />
        <div className="seg" role="group" aria-label="Scénario">
          {(['prudent', 'realiste', 'optimiste'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={projet.scenario === s} onClick={() => maj((p) => { p.scenario = s; })}>{s === 'realiste' ? 'Réaliste' : s[0].toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
        <button type="button" className="btn sec sm" aria-pressed={projet.etePourri} onClick={() => maj((p) => { p.etePourri = !p.etePourri; })}>
          {projet.etePourri ? 'Été pourri activé : juin à août −30 %' : 'Tester un été pourri'}
        </button>
      </div>
      <div className="grid g4">
        <div className="kpi"><span className="small">CA année 1</span><div className="n">{keur(a1.ca)}</div></div>
        <div className={`kpi ${a1.resultatNet < 0 ? 'bad' : ''}`}><span className="small">{r.fiscal.regime === 'is' ? 'Résultat net année 1' : 'Résultat année 1 (avant impôt sur le revenu)'}</span><div className="n">{keur(a1.resultatNet)}</div></div>
        <div className={`kpi ${bas.montant < 0 ? 'bad' : ''}`}><span className="small">Trésorerie au plus bas</span><div className="n">{keur(bas.montant)}</div><span className="small mut">{bas.moment}, solde de départ compris</span></div>
        <div className="kpi"><span className="small">Besoin de financement{r.plan.tvaAvancee > 0 ? ' (TVA à avancer comprise)' : ''}</span><div className="n">{keur(r.plan.totalBesoins)}</div></div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,340px)', gap: 20, alignItems: 'start' }}>
        <div className="card"><h3>Chiffre d’affaires et trésorerie, mois par mois</h3><Graphique projet={projet} r={r} /></div>
        <div className="card"><h3>Le regard du banquier</h3><ListeAlertes alertes={alertes} /></div>
      </div>
      <div className="grid g2">
        <div className="card"><h3>Plan de financement initial</h3><TableauPlan r={r} /></div>
        <div className="card">
          <h3>Seuil de rentabilité</h3>
          <p>{Number.isFinite(r.seuil.caSeuil) ? <>Il faut <b>{eur(r.seuil.caSeuil)}</b> de CA sur l’année 1 pour couvrir toutes les charges{r.fiscal.regime !== 'is' ? ' et ce que tu prélèves' : ''}, soit {pct(r.seuil.caSeuil / Math.max(1, a1.ca))} du CA prévu.</> : 'Avec ces marges, aucun chiffre d’affaires ne couvre les charges.'}</p>
          <p className="mut">{r.seuil.moisAtteint ? `Atteint en ${r.seuil.moisAtteint} (CA cumulé).` : 'Non atteint sur l’année 1.'} Marge sur coûts variables : {pct(r.seuil.tauxMargeSurCoutsVariables)}.</p>
          {r.chargesMateriel.length > 0 && (
            <>
              <h3 style={{ marginTop: 12 }}>Charges ajoutées pour le matériel</h3>
              {r.chargesMateriel.map((c) => <p key={c.libelle} className="small">{c.libelle} : {eur(c.montant)} par an</p>)}
            </>
          )}
        </div>
      </div>
      <div className="card scroll"><h3>Compte de résultat prévisionnel sur 3 ans</h3><TableauCR r={r} /></div>
      <div className="card scroll"><h3>Plan de trésorerie, année 1</h3><TableauTresorerie r={r} /></div>
      <div className="card scroll"><h3>Bilan prévisionnel simplifié</h3><TableauBilan r={r} /></div>
    </div>
  );
}
