'use client';
import { projetDiagnosticAvecEntretien } from '@/lib/entretien';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Graphique } from '@/components/Previsionnel';
import { calculer, MOIS_LONGS } from '@/engine';
import { lancerDiagnostic, REPONSES_PAR_DEFAUT, type Ouverture, type Reponses, type Zone } from '@/lib/diagnostic';
import { keur } from '@/lib/format';

export const CLE_DIAGNOSTIC = 'previglace:diagnostic:v1';

function Choix<T extends string | number | boolean>({ titre, valeur, options, onChange }: { titre: string; valeur: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend style={{ fontWeight: 600, marginBottom: 6 }}>{titre}</legend>
      <div className="row" style={{ gap: 6 }}>
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" className="btn sec sm" aria-pressed={valeur === v} onClick={() => onChange(v)}
            style={valeur === v ? { background: 'var(--cocoa)', color: '#fff', borderColor: 'var(--cocoa)' } : undefined}>{l}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function Questionnaire({ children }: { children: React.ReactNode }) {
  const [r, setR] = useState<Reponses>(REPONSES_PAR_DEFAUT);
  const [vu, setVu] = useState(false);
  const maj = <K extends keyof Reponses>(k: K) => (v: Reponses[K]) => setR((x) => ({ ...x, [k]: v }));
  const res = useMemo(() => (vu ? lancerDiagnostic(r) : null), [vu, r]);
  const calc = useMemo(() => (res ? calculer(res.projet) : null), [res]);
  const aucunMode = !r.boutique && !r.marches && !r.stands && !r.ambulant;

  function voir() {
    setVu(true);
    try {
      localStorage.setItem(CLE_DIAGNOSTIC, JSON.stringify(projetDiagnosticAvecEntretien(lancerDiagnostic(r).projet, r)));
    } catch {
      /* navigateur sans stockage : pas grave */
    }
    requestAnimationFrame(() => document.getElementById('resultat')?.scrollIntoView({ behavior: 'smooth' }));
  }

  const n = res?.problemes.length ?? 0;
  const premier = res?.problemes[0];

  return (
    <>
      <header className="top"><div className="wrap"><Link href="/" className="logo">Prévi<span>Glace</span></Link></div></header>
      <main className="wrap" style={{ maxWidth: 900, paddingBottom: 60 }}>
        <section className="hero" style={{ paddingBottom: 16 }}>
          <span className="tag">Gratuit · 3 minutes · sans inscription</span>
          <h1 style={{ marginTop: 12 }}>Ce que ton banquier va reprocher à ton projet</h1>
          <p className="mut">Réponds à quelques questions. Le logiciel calcule ton prévisionnel et repère les points faibles, comme le ferait un banquier.</p>
        </section>

        <div className="card grid" style={{ gap: 18 }}>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600, marginBottom: 6 }}>Où vas-tu vendre ? (plusieurs choix possibles)</legend>
            <div className="row" style={{ gap: 6 }}>
              {([['boutique', 'Boutique'], ['marches', 'Marchés'], ['stands', 'Stands en grande surface / événements'], ['ambulant', 'Vente ambulante']] as const).map(([k, l]) => (
                <button key={k} type="button" className="btn sec sm" aria-pressed={r[k]} onClick={() => maj(k)(!r[k])}
                  style={r[k] ? { background: 'var(--cocoa)', color: '#fff', borderColor: 'var(--cocoa)' } : undefined}>{r[k] ? '✓ ' : ''}{l}</button>
              ))}
            </div>
          </fieldset>
          <Choix<Zone> titre="Ton emplacement" valeur={r.zone} onChange={maj('zone')} options={[['bord-de-mer', 'Bord de mer'], ['centre-ville', 'Centre-ville'], ['montagne', 'Montagne'], ['campagne', 'Village / périurbain']]} />
          <Choix<Ouverture> titre="Quand es-tu ouvert ?" valeur={r.ouverture} onChange={maj('ouverture')} options={[['annee', 'Toute l’année'], ['mars-octobre', 'De mars à octobre'], ['avril-septembre', 'D’avril à septembre']]} />
          {r.boutique && (
            <>
              <Choix titre="Clients par jour en juillet, en boutique" valeur={r.clientsJourEte} onChange={maj('clientsJourEte')} options={[[100, '100'], [200, '200'], [300, '300'], [450, '450'], [600, '600 et +']]} />
              <Choix titre="Panier moyen par client (TTC)" valeur={r.panierTTC} onChange={maj('panierTTC')} options={[[4, '4 €'], [5, '5 €'], [6, '6 €'], [7.5, '7,50 €'], [9, '9 €']]} />
              <Choix titre="Loyer mensuel (HT)" valeur={r.loyer} onChange={maj('loyer')} options={[[800, '800 €'], [1500, '1 500 €'], [2500, '2 500 €'], [4000, '4 000 €']]} />
              <Choix titre="Travaux d’aménagement" valeur={r.travaux} onChange={maj('travaux')} options={[[5000, '5 000 €'], [25000, '25 000 €'], [50000, '50 000 €'], [90000, '90 000 €']]} />
            </>
          )}
          {r.marches && <Choix titre="Marchés par semaine, en saison" valeur={r.marchesParSemaine} onChange={maj('marchesParSemaine')} options={[[1, '1'], [2, '2'], [4, '4'], [6, '6']]} />}
          {r.stands && <Choix titre="Jours de stand par an" valeur={r.joursStandsParAn} onChange={maj('joursStandsParAn')} options={[[5, '5'], [10, '10'], [25, '25'], [50, '50']]} />}
          {r.ambulant && <Choix titre="Sorties par mois en été (vente ambulante)" valeur={r.sortiesAmbulantParMoisEte} onChange={maj('sortiesAmbulantParMoisEte')} options={[[6, '6'], [12, '12'], [20, '20'], [26, '26']]} />}
          <Choix titre="Ta machine à glace italienne" valeur={r.machineEtat} onChange={maj('machineEtat')} options={[['neuve', 'Neuve'], ['occasion', 'D’occasion'], ['aucune', 'Pas de machine italienne']]} />
          {r.machineEtat !== 'aucune' && (
            <>
              <Choix titre="Son prix" valeur={r.machinePrix} onChange={maj('machinePrix')} options={[[1000, '1 000 €'], [4000, '4 000 €'], [8000, '8 000 €'], [12000, '12 000 €'], [18000, '18 000 €']]} />
              <Choix titre="Sais-tu qui la répare en cas de panne en plein été ?" valeur={r.machineSavConnu} onChange={maj('machineSavConnu')} options={[[true, 'Oui, un technicien proche'], [false, 'Pas encore']]} />
            </>
          )}
          <Choix titre="Autre matériel (vitrine, pasteurisateur, turbine, froid, mobilier)" valeur={r.autresEquipements} onChange={maj('autresEquipements')} options={[[10000, '10 000 €'], [35000, '35 000 €'], [60000, '60 000 €'], [90000, '90 000 €']]} />
          <Choix titre="Ton apport personnel" valeur={r.apport} onChange={maj('apport')} options={[[0, 'Aucun'], [10000, '10 000 €'], [25000, '25 000 €'], [40000, '40 000 €'], [70000, '70 000 €']]} />
          <Choix titre="Prêt d’honneur obtenu" valeur={r.pretHonneur} onChange={maj('pretHonneur')} options={[[0, 'Non'], [10000, '10 000 €'], [20000, '20 000 €']]} />
          <Choix titre="Ta rémunération mensuelle, charges comprises" valeur={r.remuneration} onChange={maj('remuneration')} options={[[0, 'Rien au début'], [1200, '1 200 €'], [1800, '1 800 €'], [2500, '2 500 €'], [3500, '3 500 €']]} />
          <Choix titre="Saisonniers en plein été" valeur={r.saisonniersEte} onChange={maj('saisonniersEte')} options={[[0, 'Aucun'], [1, '1'], [2, '2'], [4, '4'], [6, '6']]} />
          <button className="btn" type="button" onClick={voir} disabled={aucunMode} style={{ justifySelf: 'start' }}>
            {aucunMode ? 'Choisis au moins un lieu de vente' : vu ? 'Mettre à jour mon diagnostic' : 'Voir mon diagnostic'}
          </button>
        </div>

        {res && calc && (
          <section id="resultat" style={{ marginTop: 32 }} className="grid">
            <h2>{n === 0 ? 'Aucun point bloquant détecté' : `${n} point${n > 1 ? 's' : ''} que ton banquier va relever`}</h2>
            <div className="grid g3">
              <div className="kpi"><span className="small">Budget de départ</span><div className="n">{keur(calc.plan.totalBesoins)}</div></div>
              <div className="kpi"><span className="small">CA année 1</span><div className="n">{keur(calc.annees[0].ca)}</div></div>
              <div className={`kpi ${res.tresorerieMin < 0 ? 'bad' : ''}`}><span className="small">Trésorerie au plus bas</span><div className="n">{keur(res.tresorerieMin)}</div></div>
              <div className="kpi"><span className="small">Mois où ta trésorerie baisse</span><div className="n">{res.moisDifficiles} sur 12</div></div>
              <div className="kpi"><span className="small">À vendre par an pour couvrir tes dépenses</span><div className="n">{keur(calc.seuil.caSeuil)}</div></div>
            </div>
            {premier && (
              <div className={`al ${premier.gravite}`}>
                <span className="pastille" aria-hidden />
                <div><b>{premier.titre}</b><span className="small">{premier.detail}</span></div>
              </div>
            )}
            {res.problemes.slice(1).map((a, i) => (
              <div key={a.code} className={`al ${a.gravite}`} aria-label="Point réservé aux clients" style={{ position: 'relative', overflow: 'hidden' }}>
                <span className="pastille" aria-hidden />
                <div style={{ filter: 'blur(5px)', userSelect: 'none' }} aria-hidden>
                  <b>Point n°{i + 2} détecté sur ton projet</b>
                  <span className="small">Le détail de ce point et la solution chiffrée sont disponibles dans ton espace PréviGlace.</span>
                </div>
                <span className="small" style={{ position: 'absolute', right: 14, top: 12, fontWeight: 700 }}>🔒 Réservé aux clients</span>
              </div>
            ))}
            <div className="card">
              <h3>Ta trésorerie, mois par mois (année 1)</h3>
              <Graphique projet={res.projet} r={calc} />
              <p className="small mut">
                {res.tresorerieMin < 0
                  ? `Ta trésorerie passe dans le rouge (au plus bas en ${MOIS_LONGS[calc.mois[calc.mois.slice(0, 12).findIndex((m) => m.tresorerieFin === res.tresorerieMin)].calendaire]}). Les solutions pour passer ces mois sont dans ton espace.`
                  : 'Les mois où la barre baisse sont ceux où ton projet perd de l’argent. Les solutions pour les passer sont dans ton espace.'}
              </p>
            </div>
            <h2 style={{ marginTop: 16 }}>Les solutions et ton dossier banque complet</h2>
            <p className="mut">Tes réponses sont reprises dans ton espace : tu n’as pas à tout ressaisir.</p>
            {children}
            <p className="small mut">Diagnostic indicatif, calculé avec des valeurs moyennes du métier. Il ne remplace pas un prévisionnel complet.</p>
          </section>
        )}
      </main>
    </>
  );
}
