'use client';
import { useState } from 'react';
import { actionsRetenues, pretPourLaBanque, tresoreriePlusBasse, type Alerte, type DiagnosticCoach, type Projet, type ResultatPrevisionnel } from '@/engine';
import { SECTIONS_BP, sectionsVides, texteSection } from '@/lib/dossier';
import { eur, keur, pct } from '@/lib/format';
import { Graphique, ListeAlertes, TableauBilan, TableauCR, TableauPlan, TableauTresorerie } from './Previsionnel';

type Maj = (fn: (p: Projet) => void) => void;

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

interface Risque { code: string; titre: string; constat: string; solutionAuto?: string }

/** Les risques vus par le banquier : constat neutre, et la solution retenue par le porteur. */
export function risques(projet: Projet, alertes: Alerte[], d: DiagnosticCoach): Risque[] {
  const out: Risque[] = alertes.filter((a) => a.gravite !== 'ok').map((a) => ({ code: a.code, titre: a.titre, constat: a.banquier }));
  if (d.periode) {
    const actions = actionsRetenues(projet);
    out.push({
      code: 'creux-hiver',
      titre: 'Saisonnalité et creux d’hiver',
      constat: d.explicationBanquier,
      solutionAuto: actions.length
        ? `Activités prévues pour lisser la saisonnalité : ${actions.map((a) => a.nom.toLowerCase()).join(', ')}. Trésorerie de fin d’année 1 portée de ${eur(d.tresorerieFinSansActions)} à ${eur(d.tresorerieFinAvecActions)}.`
        : undefined,
    });
  }
  return out;
}

const cleSolution = (code: string) => `solution:${code}`;

export function risquesSansSolution(projet: Projet, alertes: Alerte[], d: DiagnosticCoach): Risque[] {
  return risques(projet, alertes, d).filter((x) => !x.solutionAuto && !(projet.textes?.[cleSolution(x.code)] ?? '').trim());
}

export function Dossier({ projet, maj, r, alertes, d, nomInscription }: { projet: Projet; maj: Maj; r: ResultatPrevisionnel; alertes: Alerte[]; d: DiagnosticCoach; nomInscription?: string }) {
  // Couverture : nom complet donné à l'inscription quand le prénom du porteur y correspond (sinon le prénom seul).
  const p0 = (projet.porteur ?? '').trim();
  const nomPorteur = nomInscription && (!p0 || nomInscription.toLowerCase().startsWith(p0.toLowerCase())) ? nomInscription : p0;
  const a1 = r.annees[0];
  const pret = r.prets.find((p) => p.libelle.toLowerCase().includes('bancaire'));
  const bas = tresoreriePlusBasse(r);
  const vides = sectionsVides(projet, r);
  const sansSolution = risquesSansSolution(projet, alertes, d);
  const incomplet = vides.length > 0 || sansSolution.length > 0;
  const [avertir, setAvertir] = useState(false);
  const imprimer = () => { if (incomplet) setAvertir(true); else window.print(); };
  const majTexte = (id: string, v: string) => maj((p) => { p.textes = { ...(p.textes ?? {}), [id]: v }; });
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
          <button className="btn" type="button" onClick={imprimer}>Imprimer ou enregistrer en PDF</button>
        </div>
        {avertir && incomplet && (
          <div className="al attention" role="alert" style={{ marginTop: 12 }}>
            <span className="pastille" aria-hidden />
            <div>
              <b>Ton dossier n’est pas complet</b>
              <span className="small">{[vides.length ? `${vides.length} partie${vides.length > 1 ? 's' : ''} vide${vides.length > 1 ? 's' : ''}` : '', sansSolution.length ? `${sansSolution.length} risque${sansSolution.length > 1 ? 's' : ''} sans solution retenue` : ''].filter(Boolean).join(' et ')} : le banquier verra « À compléter ».</span>
              <div className="row" style={{ marginTop: 8, gap: 8 }}>
                <button className="btn sm" type="button" onClick={() => setAvertir(false)}>Je complète d’abord</button>
                <button className="btn sec sm" type="button" onClick={() => { setAvertir(false); window.print(); }}>Imprimer quand même</button>
              </div>
            </div>
          </div>
        )}
        <p className={pret_ok && !incomplet ? '' : 'mut'}>{pret_ok ? (incomplet ? 'Aucun point bloquant, mais il reste des parties à compléter.' : 'Aucun point bloquant et rien à compléter : ton dossier peut partir.') : 'Corrige d’abord les points bloquants ci-dessous, le banquier les verra.'}</p>
        {vides.length > 0 && (
          <div className="al attention">
            <span className="pastille" aria-hidden />
            <div><b>Parties vides</b><span className="small">{vides.map((v, i) => <span key={v.id}>{i ? ', ' : ''}<a href={`#bp-${v.id}`}>{v.titre}</a></span>)}</span></div>
          </div>
        )}
        {sansSolution.length > 0 && (
          <div className="al attention">
            <span className="pastille" aria-hidden />
            <div><b>Risques sans solution retenue</b><span className="small">Écris pour chacun ce que tu as prévu : {sansSolution.map((v, i) => <span key={v.code}>{i ? ', ' : ''}<a href={`#risque-${v.code.replace(/[^a-z0-9-]/gi, '-')}`}>{v.titre}</a></span>)}.</span></div>
          </div>
        )}
        <ListeAlertes alertes={alertes.filter((a) => a.gravite !== 'ok')} />
      </div>

      <section className="cover">
        <p style={{ color: '#e7c9bb', margin: 0 }}>Dossier de financement</p>
        <h1 style={{ color: '#fff' }}>{projet.nom}</h1>
        <p style={{ color: '#e7c9bb' }}>{[nomPorteur, projet.ville].filter(Boolean).join(' · ')}</p>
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
        <h2>Synthèse : les cinq questions clés du financement</h2>
        {[
          ['Quel est le projet ?', textes.projet?.split('\n')[0] || `${projet.nom}, à ${projet.ville} : ${modes.join(', ')}.`],
          ['Pourquoi peut-il marcher ?', textes.marche?.split('\n')[0] || 'À compléter dans la partie « Le marché et la concurrence ».'],
          ['Comment gagnera-t-il de l’argent ?', `Marge brute de ${pct(a1.margeBrute / Math.max(1, a1.ca))}, ${r.fiscal.regime === 'is' ? 'résultat net' : 'résultat avant impôt sur le revenu'} de ${eur(a1.resultatNet)} en année 1 (scénario ${scen}). Trésorerie au plus bas : ${eur(bas.montant)} ${bas.moment}.`],
          ['Combien faut-il, et pour quoi faire ?', `${eur(r.plan.totalBesoins)}, dont ${eur(r.plan.emplois[0].montant)} d’investissements. Apport ${eur(projet.financement.apport)}${pret ? `, prêt bancaire demandé ${eur(pret.montant)} sur ${Math.round(pret.dureeMois / 12)} ans` : ''}.`],
          ['Pourquoi le porteur est-il capable ?', textes.porteur?.split('\n')[0] || `Apport personnel de ${pct(projet.financement.apport / Math.max(1, r.plan.totalBesoins))}. Parcours à compléter dans « Le porteur de projet ».`],
        ].map(([q, a]) => <div key={q} className="q"><b>{q}</b><span>{a}</span></div>)}
      </section>

      {SECTIONS_BP.map((s) => {
        const t = texteSection(projet, r, s.id);
        return (
          <section key={s.id} id={`bp-${s.id}`}>
            <h2>{s.titre}</h2>
            <textarea className="noprint" rows={5} placeholder={s.aide} value={t} onChange={(e) => majTexte(s.id, e.target.value)} />
            {textes[s.id] === undefined && t && <p className="small mut noprint">Prérempli avec tes chiffres : tu peux le compléter.</p>}
            <div className="print-only" style={{ whiteSpace: 'pre-wrap' }}>{t || <span className="mut">À compléter.</span>}</div>
            {s.id === 'juridique' && (
              <div style={{ marginTop: 8 }}>
                <b className="small">Hypothèses retenues dans les calculs</b>
                {r.fiscal.hypotheses.map((h) => <p key={h} className="small" style={{ margin: '4px 0' }}>{h}</p>)}
              </div>
            )}
          </section>
        );
      })}

      <section>
        <h2>Dossier financier</h2>
        <div className="bloc-print"><h3>Plan de financement initial</h3><TableauPlan r={r} /></div>
        <div className="bloc-print"><h3 style={{ marginTop: 20 }}>Chiffre d’affaires et trésorerie, année 1</h3><Graphique projet={projet} r={r} /></div>
        <div className="bloc-print"><h3 style={{ marginTop: 20 }}>Compte de résultat prévisionnel</h3><div className="scroll"><TableauCR r={r} /></div></div>
        <div className="bloc-print paysage"><h3 style={{ marginTop: 20 }}>Plan de trésorerie, année 1</h3><div className="scroll"><TableauTresorerie r={r} /></div></div>
        <div className="bloc-print"><h3 style={{ marginTop: 20 }}>Bilan simplifié</h3><div className="scroll"><TableauBilan r={r} /></div></div>
      </section>

      <section>
        <h2>Risques identifiés et solutions retenues</h2>
        {risques(projet, alertes, d).map((x) => {
          const cle = cleSolution(x.code);
          const sol = x.solutionAuto ?? textes[cle] ?? '';
          return (
            <div key={x.code} id={`risque-${x.code.replace(/[^a-z0-9-]/gi, '-')}`} className="q">
              <b>{x.titre}</b>
              <span>{x.constat}</span>
              {x.solutionAuto ? <span><b>Solution retenue : </b>{x.solutionAuto}</span> : (
                <>
                  <label className="noprint small" style={{ display: 'block', marginTop: 6 }}>
                    Solution retenue (écrite pour le banquier, par exemple « Une révision complète sera faite avant l’ouverture par … »)
                    <textarea rows={2} value={sol} onChange={(e) => majTexte(cle, e.target.value)} />
                  </label>
                  <span className="print-only"><b>Solution retenue : </b>{sol || 'À compléter.'}</span>
                </>
              )}
            </div>
          );
        })}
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
