'use client';
import { projetDiagnosticAvecEntretien } from '@/lib/entretien';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Graphique } from '@/components/Previsionnel';
import { calculer, MOIS_LONGS } from '@/engine';
import { lancerDiagnostic, REPONSES_PAR_DEFAUT, type Reponses, type Zone } from '@/lib/diagnostic';
import { keur } from '@/lib/format';
import { LISTES } from '@/lib/listes';
import { materielPropose, MATERIELS, PRODUITS } from '@/lib/materiel';
import { ListeNombre } from '@/components/ListeNombre';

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

const euro = (v: number) => `${v.toLocaleString('fr-FR')} €`;

function Nombre({ titre, cle, valeur, onChange, format = euro, zero, aide }: { titre: string; cle: keyof typeof LISTES; valeur: number; onChange: (v: number) => void; format?: (v: number) => string; zero?: string; aide?: string }) {
  return (
    <div>
      <label htmlFor={`q-${cle}`} style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>{titre}</label>
      <ListeNombre id={`q-${cle}`} valeur={valeur} valeurs={LISTES[cle]} onChange={onChange} format={format} zero={zero} />
      {aide && <p className="small mut" style={{ margin: '4px 0 0' }}>{aide}</p>}
    </div>
  );
}

export function Questionnaire({ children }: { children: React.ReactNode }) {
  const [r, setR] = useState<Reponses>(REPONSES_PAR_DEFAUT);
  const [vu, setVu] = useState(false);
  const maj = <K extends keyof Reponses>(k: K) => (v: Reponses[K]) => setR((x) => ({ ...x, [k]: v }));
  const res = useMemo(() => (vu ? lancerDiagnostic(r) : null), [vu, r]);
  const calc = useMemo(() => (res ? calculer(res.projet) : null), [res]);
  const aucunMode = !r.boutique && !r.marches && !r.stands && !r.ambulant;
  const aucunProduit = r.produits.length === 0;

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
          <div>
            <span style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Quand es-tu ouvert ?</span>
            <div className="row" style={{ gap: 8 }}>
              <label className="row" style={{ gap: 6 }}>Premier mois d’ouverture
                <select className="liste" aria-label="Mois d’ouverture" value={r.moisOuverture} onChange={(e) => maj('moisOuverture')(Number(e.target.value))}>
                  {MOIS_LONGS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </label>
              <label className="row" style={{ gap: 6 }}>Dernier mois travaillé (inclus)
                <select className="liste" aria-label="Dernier mois d’ouverture" value={r.moisFermeture} onChange={(e) => maj('moisFermeture')(Number(e.target.value))}>
                  {MOIS_LONGS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
              </label>
            </div>
            <p className="small mut" style={{ margin: '4px 0 0' }}>Si tu fermes le 1er septembre, choisis août comme dernier mois. Ouvert toute l’année : janvier à décembre.</p>
          </div>
          {r.boutique && (
            <>
              <Nombre titre="Clients par jour en août (ton plus gros mois), en boutique" cle="clientsJourEte" valeur={r.clientsJourEte} onChange={maj('clientsJourEte')} format={(v) => `${v.toLocaleString('fr-FR')} clients`} />
              <Nombre titre="Panier moyen par client (TTC)" cle="panierTTC" valeur={r.panierTTC} onChange={maj('panierTTC')} format={(v) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} />
              <Nombre titre="Loyer mensuel, charges comprises" cle="loyer" valeur={r.loyer} onChange={maj('loyer')} zero="Pas de loyer" />
              <Nombre titre="Travaux d’aménagement" cle="travaux" valeur={r.travaux} onChange={maj('travaux')} zero="Aucun travaux" />
            </>
          )}
          {r.marches && <Nombre titre="Marchés par semaine, en saison" cle="marchesParSemaine" valeur={r.marchesParSemaine} onChange={maj('marchesParSemaine')} format={(v) => `${v} par semaine`} />}
          {r.stands && <Nombre titre="Jours de stand par an" cle="joursStandsParAn" valeur={r.joursStandsParAn} onChange={maj('joursStandsParAn')} format={(v) => `${v} jour${v > 1 ? 's' : ''}`} />}
          {r.ambulant && <Nombre titre="Sorties par mois en été (vente ambulante)" cle="sortiesAmbulantParMoisEte" valeur={r.sortiesAmbulantParMoisEte} onChange={maj('sortiesAmbulantParMoisEte')} format={(v) => `${v} sorties`} />}
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 600, marginBottom: 6 }}>Qu’est-ce que tu veux vendre ? (plusieurs choix possibles)</legend>
            <div className="row" style={{ gap: 6 }}>
              {PRODUITS.map(({ v, l }) => {
                const on = r.produits.includes(v);
                return (
                  <button key={v} type="button" className="btn sec sm" aria-pressed={on}
                    onClick={() => maj('produits')(on ? r.produits.filter((x) => x !== v) : [...r.produits, v])}
                    style={on ? { background: 'var(--cocoa)', color: '#fff', borderColor: 'var(--cocoa)' } : undefined}>{on ? '✓ ' : ''}{l}</button>
                );
              })}
            </div>
          </fieldset>
          <Nombre titre="Budget total de ton matériel" cle="materielBudget" valeur={r.materielBudget} onChange={maj('materielBudget')}
            aide={`Matériel pris en compte : ${materielPropose(r.produits, r.ambulant).map((x) => MATERIELS[x.cle].libelle.toLowerCase()).join(', ')}. Tu le détailleras machine par machine dans ton espace.`} />
          <Choix titre="Ton matériel sera plutôt…" valeur={r.materielEtat} onChange={maj('materielEtat')} options={[['neuf', 'Neuf'], ['occasion', 'D’occasion'], ['mixte', 'Un peu des deux']]} />
          <Choix titre="Sais-tu qui le répare en cas de panne en plein été ?" valeur={r.materielSavConnu} onChange={maj('materielSavConnu')} options={[[true, 'Oui, un technicien proche'], [false, 'Pas encore']]} />
          <Nombre titre="Ton apport personnel" cle="apport" valeur={r.apport} onChange={maj('apport')} zero="Aucun apport" />
          <Nombre titre="Prêt d’honneur obtenu ou demandé" cle="pretHonneur" valeur={r.pretHonneur} onChange={maj('pretHonneur')} zero="Pas de prêt d’honneur" />
          <Nombre titre="Ta rémunération mensuelle, charges comprises" cle="remuneration" valeur={r.remuneration} onChange={maj('remuneration')} zero="Rien au début" />
          <Nombre titre="Saisonniers en plein été" cle="saisonniersEte" valeur={r.saisonniersEte} onChange={maj('saisonniersEte')} format={(v) => `${v} saisonnier${v > 1 ? 's' : ''}`} zero="Aucun" />
          <button className="btn" type="button" onClick={voir} disabled={aucunMode || aucunProduit} style={{ justifySelf: 'start' }}>
            {aucunMode ? 'Choisis au moins un lieu de vente' : aucunProduit ? 'Choisis au moins un produit à vendre' : vu ? 'Mettre à jour mon diagnostic' : 'Voir mon diagnostic'}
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
