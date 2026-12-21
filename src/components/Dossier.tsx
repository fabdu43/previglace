'use client';
import { actionsRetenues, pretPourLaBanque, type Alerte, type DiagnosticCoach, type Projet, type ResultatPrevisionnel } from '@/engine';
import { eur, keur, pct } from '@/lib/format';
import { Graphique, ListeAlertes, TableauBilan, TableauCR, TableauPlan, TableauTresorerie } from './Previsionnel';

type Maj = (fn: (p: Projet) => void) => void;

export const SECTIONS_BP: { id: string; titre: string; aide: string }[] = [
  { id: 'porteur', titre: 'Le porteur de projet', aide: 'Ton parcours, ton expérience en glacier ou en commerce, ta formation, ta motivation.' },
  { id: 'projet', titre: 'Le projet', aide: 'Ton concept, tes produits, ta gamme, ton positionnement prix, tes horaires.' },
  { id: 'marche', titre: 'Le marché et la concurrence', aide: 'Ta zone, ta clientèle, les glaciers concurrents, les flux de passage.' },
  { id: 'commercial', titre: 'Stratégie commerciale et communication', aide: 'Comment tu fais venir les clients et comment tu les fais revenir.' },
  { id: 'moyens', titre: 'Moyens : local, équipements, fournisseurs, équipe', aide: 'Le local, le matériel retenu, tes fournisseurs, ton équipe et les saisonniers.' },
  { id: 'juridique', titre: 'Structure juridique, fiscale et sociale', aide: 'Statut retenu (SAS, SARL…), régime fiscal, ton statut social.' },
];

const PIECES = [
  'Pièce d’identité et justificatif de domicile',
  'CV et attestation de formation glacier',
  'Projet de statuts ou Kbis',
  'Devis du matériel et des travaux',
  'Bail ou promesse de bail',
  'Justificatif d’apport',
  'Accord de prêt d’honneur ou d’aides',
  'Autorisations de la mairie, des placiers et accords des grandes surfaces',
  'Relevés bancaires récents',
];

function risques(projet: Projet, alertes: Alerte[], d: DiagnosticCoach): [string, string][] {
  const out: [string, string][] = alertes.filter((a) => a.gravite !== 'ok').map((a) => [a.titre, a.detail]);
  const actions = actionsRetenues(projet);
  out.push([
    'Creux d’hiver',
    actions.length
      ? `Activités prévues pour lisser la saisonnalité : ${actions.map((a) => a.nom.toLowerCase()).join(', ')}. Trésorerie de fin d’année 1 portée de ${eur(d.tresorerieFinSansActions)} à ${eur(d.tresorerieFinAvecActions)}.`
      : d.periode
        ? `${d.explication} Aucune activité d’hiver n’est encore prévue.`
        : 'La trésorerie ne baisse sur aucun mois de l’année 1.',
  ]);
  return out;
}

export function Dossier({ projet, maj, r, alertes, d }: { projet: Projet; maj: Maj; r: ResultatPrevisionnel; alertes: Alerte[]; d: DiagnosticCoach }) {
  const a1 = r.annees[0];
  const pret = r.prets.find((p) => p.libelle.toLowerCase().includes('bancaire'));
  const min = Math.min(...r.mois.slice(0, 12).map((m) => m.tresorerieFin));
  const modes = projet.pointsDeVente.filter((p) => p.actif).map((p) => p.nom.toLowerCase());
  const textes = projet.textes ?? {};
  const pieces = new Set((textes.pieces ?? '').split('|').filter(Boolean));
  const pret_ok = pretPourLaBanque(alertes);
  const scen = { prudent: 'prudent', realiste: 'réaliste', optimiste: 'optimiste' }[projet.scenario];

  return (
    <div className="doc">
      <div className="card noprint" style={{ marginBottom: 20 }}>
        <div className="row">
          <h2 style={{ margin: 0 }}>Prêt pour la banque ?</h2>
          <span className="spacer" />
          <button className="btn" type="button" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
        </div>
        <p className={pret_ok ? '' : 'mut'}>{pret_ok ? 'Aucun point bloquant : ton dossier peut partir.' : 'Corrige d’abord les points bloquants ci-dessous, le banquier les verra.'}</p>
        <ListeAlertes alertes={alertes.filter((a) => a.gravite !== 'ok')} />
      </div>

      <section className="cover">
        <p style={{ color: '#e7c9bb', margin: 0 }}>Dossier de financement</p>
        <h1 style={{ color: '#fff' }}>{projet.nom}</h1>
        <p style={{ color: '#e7c9bb' }}>{projet.porteur} · {projet.ville}</p>
        <div className="grid g3" style={{ marginTop: 20 }}>
          {[['Montant demandé', eur(pret?.montant ?? 0)], ['Besoin total', eur(r.plan.totalBesoins)], ['CA année 1', keur(a1.ca)]].map(([l, v]) => (
            <div key={l} style={{ background: '#ffffff14', borderRadius: 12, padding: 12 }}>
              <span className="small" style={{ color: '#e7c9bb' }}>{l}</span>
              <div style={{ font: '800 24px Outfit, sans-serif' }}>{v}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2>Synthèse : les cinq réponses que cherche ton banquier</h2>
        {[
          ['Quel est le projet ?', textes.projet?.split('\n')[0] || `${projet.nom}, à ${projet.ville} : ${modes.join(', ')}.`],
          ['Pourquoi peut-il marcher ?', textes.marche?.split('\n')[0] || 'À compléter dans la partie « Le marché et la concurrence ».'],
          ['Comment gagnera-t-il de l’argent ?', `Marge brute de ${pct(a1.margeBrute / Math.max(1, a1.ca))}, résultat net de ${eur(a1.resultatNet)} en année 1 (scénario ${scen}). Trésorerie au plus bas : ${eur(min)}.`],
          ['Combien faut-il, et pour quoi faire ?', `${eur(r.plan.totalBesoins)}, dont ${eur(r.plan.emplois[0].montant)} d’investissements. Apport ${eur(projet.financement.apport)}${pret ? `, prêt bancaire demandé ${eur(pret.montant)} sur ${Math.round(pret.dureeMois / 12)} ans` : ''}.`],
          ['Pourquoi le porteur est-il capable ?', textes.porteur?.split('\n')[0] || `Apport personnel de ${pct(projet.financement.apport / Math.max(1, r.plan.totalBesoins))}. Parcours à compléter dans « Le porteur de projet ».`],
        ].map(([q, a]) => <div key={q} className="q"><b>{q}</b><span>{a}</span></div>)}
      </section>

      {SECTIONS_BP.map((s) => (
        <section key={s.id}>
          <h2>{s.titre}</h2>
          <textarea className="noprint" rows={5} placeholder={s.aide} value={textes[s.id] ?? ''} onChange={(e) => maj((p) => { p.textes = { ...(p.textes ?? {}), [s.id]: e.target.value }; })} />
          <div className="print-only" style={{ whiteSpace: 'pre-wrap' }}>{textes[s.id] || <span className="mut">À compléter.</span>}</div>
        </section>
      ))}

      <section>
        <h2>Dossier financier</h2>
        <h3>Plan de financement initial</h3>
        <TableauPlan r={r} />
        <h3 style={{ marginTop: 20 }}>Chiffre d’affaires et trésorerie, année 1</h3>
        <Graphique projet={projet} r={r} />
        <h3 style={{ marginTop: 20 }}>Compte de résultat prévisionnel</h3>
        <div className="scroll"><TableauCR r={r} /></div>
        <h3 style={{ marginTop: 20 }}>Plan de trésorerie, année 1</h3>
        <div className="scroll"><TableauTresorerie r={r} /></div>
        <h3 style={{ marginTop: 20 }}>Bilan simplifié</h3>
        <div className="scroll"><TableauBilan r={r} /></div>
      </section>

      <section>
        <h2>Risques identifiés et solutions retenues</h2>
        {risques(projet, alertes, d).map(([t, x]) => <div key={t} className="q"><b>{t}</b><span>{x}</span></div>)}
      </section>

      <section>
        <h2>Pièces à joindre</h2>
        {PIECES.map((p) => (
          <label key={p} className="row" style={{ gap: 8, padding: '4px 0' }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={pieces.has(p)} onChange={(e) => maj((pr) => {
              const s = new Set((pr.textes?.pieces ?? '').split('|').filter(Boolean));
              if (e.target.checked) s.add(p); else s.delete(p);
              pr.textes = { ...(pr.textes ?? {}), pieces: [...s].join('|') };
            })} />
            {p}
          </label>
        ))}
      </section>
      <p className="small mut" style={{ marginTop: 20 }}>
        Prévisions établies à partir des hypothèses du porteur de projet. Elles ne garantissent ni l’obtention d’un financement ni l’atteinte des chiffres. Réalisé avec PréviGlace.
      </p>
      <style>{`.print-only{display:none}@media print{.print-only{display:block}}`}</style>
    </div>
  );
}
