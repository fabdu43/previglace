'use client';
import { useEffect, useMemo, useState } from 'react';
import { MOIS_LONGS, tresoreriePlusBasse, type Alerte, type Projet, type ResultatPrevisionnel } from '@/engine';
import {
  avancement, BLOCS, libelleValeur, lireReponses, modifieHorsEntretien, prochaineQuestion, questionsActives,
  repondre, revenirA, valeurParDefaut, type Question,
} from '@/lib/entretien';
import { keur } from '@/lib/format';
import { questionsCouvertes, type Complements } from '@/lib/interview/complements';
import { estCleListe, LISTES } from '@/lib/listes';
import { ListeNombre } from '@/components/ListeNombre';
import { EditeurMateriel } from '@/components/EditeurMateriel';
import type { LigneMateriel } from '@/lib/materiel';

type Proposition = { valeur: unknown; libelle: string; message: string } | { valeur: null; message: string };

/** Entretien guidé : une question à la fois, dans l'ordre des blocs ; chaque réponse recalcule le prévisionnel. */
export function Entretien({ projet, setProjet, r, alertes, aller, nomInscription }: {
  nomInscription?: string;
  projet: Projet;
  setProjet: (p: Projet) => void;
  r: ResultatPrevisionnel;
  alertes: Alerte[];
  aller: (onglet: 'previsionnel' | 'dossier') => void;
}) {
  const q = useMemo(() => prochaineQuestion(projet), [projet]);
  const { faites, total } = avancement(projet);
  const reponses = lireReponses(projet);
  const [dernier, setDernier] = useState<string | null>(null);
  const horsEntretien = modifieHorsEntretien(projet);
  const tresoMin = tresoreriePlusBasse(r).montant;
  const pointsFaibles = alertes.filter((a) => a.gravite !== 'ok').length;

  const valider = (question: Question, v: unknown, commentaire?: string) => {
    if (horsEntretien && !confirm('Tu as modifié des chiffres dans « Mes hypothèses » ou avec le coach. Continuer l’entretien recalcule le prévisionnel à partir de tes réponses. On continue ?')) return;
    setProjet(repondre(projet, question, v));
    setDernier(commentaire ?? null);
  };

  const blocActuel = q ? BLOCS.findIndex((b) => b.id === q.bloc) : BLOCS.length;
  // Réponses du questionnaire, et questions auxquelles l'interview a déjà répondu (modifiables aussi ici).
  const parInterview = new Set(questionsCouvertes(projet.interview?.complements as Complements | undefined).filter((id) => !(projet.entretien?.faites ?? []).includes(id)));
  const dejaRepondues = questionsActives(reponses).filter((x) => (projet.entretien?.faites ?? []).includes(x.id) || parInterview.has(x.id));

  return (
    <div className="entretien">
      <section className="grid" style={{ gap: 14 }}>
        <div>
          <h2 style={{ marginBottom: 4 }}>Questionnaire rapide</h2>
          <p className="mut small" style={{ margin: 0 }}>Une question à la fois. Chaque réponse met ton prévisionnel à jour. Tout est enregistré : tu peux t’arrêter et reprendre quand tu veux.</p>
          <div aria-label={`${faites} questions sur ${total}`} style={{ height: 8, borderRadius: 99, background: 'var(--soft)', marginTop: 10, overflow: 'hidden' }}>
            <div style={{ width: `${Math.round((faites / Math.max(1, total)) * 100)}%`, height: '100%', background: 'var(--berry)' }} />
          </div>
          <p className="small mut" style={{ margin: '6px 0 0' }}>{faites} réponse{faites > 1 ? 's' : ''} sur {total}</p>
        </div>

        <ol className="etapes small">
          {BLOCS.map((b, i) => <li key={b.id} className={i < blocActuel ? 'fait' : i === blocActuel ? 'encours' : ''}>{b.titre}</li>)}
        </ol>

        {horsEntretien && q && (
          <div className="al attention"><span className="pastille" aria-hidden /><div><b>Tu as modifié des chiffres hors de l’entretien.</b><span className="small">Si tu réponds à une nouvelle question, le prévisionnel sera recalculé à partir de tes réponses à l’entretien.</span></div></div>
        )}

        {dernier && <div className="msg coach" role="status">{dernier}</div>}

        {q ? <CarteQuestion key={q.id} q={q} actuelle={reponses[q.id]} defaut={valeurParDefaut(q, reponses)} valider={valider} nomInscription={q.id === 'prenom' && !reponses.prenom ? nomInscription : undefined} /> : (
          <div className="card">
            <h3>Entretien terminé, bravo.</h3>
            <p className="mut">Ton prévisionnel est construit à partir de tes réponses. Regarde maintenant les chiffres et ce que le banquier va relever, puis relis ton dossier.</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => aller('previsionnel')}>Voir mon prévisionnel</button>
              <button type="button" className="btn sec" onClick={() => aller('dossier')}>Relire mon dossier banque</button>
            </div>
          </div>
        )}

        {dejaRepondues.length > 0 && (
          <details className="card">
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Mes réponses ({dejaRepondues.length})</summary>
            <ul className="small" style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
              {dejaRepondues.map((x) => (
                <li key={x.id} className="row" style={{ justifyContent: 'space-between', borderBottom: '1px solid var(--line)', padding: '6px 0', flexWrap: 'nowrap' }}>
                  <span><span className="mut">{x.texte}</span><br /><b style={{ whiteSpace: 'pre-wrap' }}>{parInterview.has(x.id) ? 'Donné pendant l’interview avec le coach' : x.type === 'texte' && String(reponses[x.id]).length > 140 ? `${String(reponses[x.id]).slice(0, 140)}…` : libelleValeur(x, reponses[x.id])}</b></span>
                  <button type="button" className="btn sec sm" onClick={() => { setProjet(revenirA(projet, x.id)); setDernier(null); }}>Modifier</button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <aside className="card">
        <h3 style={{ marginTop: 0 }}>Ton projet en direct</h3>
        <div className="grid" style={{ gap: 8 }}>
          <div className="kpi"><span className="small">Budget de départ</span><div className="n">{keur(r.plan.totalBesoins)}</div></div>
          <div className="kpi"><span className="small">Chiffre d’affaires année 1</span><div className="n">{keur(r.annees[0].ca)}</div></div>
          <div className={`kpi ${tresoMin < 0 ? 'bad' : ''}`}><span className="small">Trésorerie au plus bas</span><div className="n">{keur(tresoMin)}</div></div>
          <div className={`kpi ${pointsFaibles ? 'bad' : ''}`}><span className="small">Points que le banquier va relever</span><div className="n">{pointsFaibles}</div></div>
        </div>
        <p className="small mut" style={{ marginBottom: 0 }}>Les chiffres sont calculés par le moteur de PréviGlace, pas par l’IA.</p>
      </aside>
    </div>
  );
}

function CarteQuestion({ q, actuelle, defaut, valider, nomInscription }: { q: Question; actuelle: unknown; defaut: unknown; valider: (q: Question, v: unknown, commentaire?: string) => void; nomInscription?: string }) {
  const [corriger, setCorriger] = useState(false);
  // Le nom donné à l'inscription : on le confirme au lieu de le redemander.
  if (q.id === 'prenom' && nomInscription && !corriger) {
    return (
      <div className="card grid" style={{ gap: 12 }}>
        <div className="msg coach"><b>On commence simple : tu t’appelles bien {nomInscription} ?</b></div>
        <div className="row">
          <button type="button" className="btn" onClick={() => valider(q, nomInscription)}>Oui, c’est moi</button>
          <button type="button" className="btn sec" onClick={() => setCorriger(true)}>Non, je corrige</button>
        </div>
      </div>
    );
  }
  return <CarteQuestionDetail q={q} actuelle={actuelle ?? (q.id === 'prenom' ? nomInscription : undefined)} defaut={defaut} valider={valider} />;
}

function CarteQuestionDetail({ q, actuelle, defaut, valider }: { q: Question; actuelle: unknown; defaut: unknown; valider: (q: Question, v: unknown, commentaire?: string) => void }) {
  const [saisie, setSaisie] = useState<string>(() => (q.type === 'nombre' || q.type === 'mois' ? String(actuelle ?? defaut ?? '') : q.type === 'texte' ? String(actuelle ?? '') : ''));
  const [coches, setCoches] = useState<string[]>(() => (q.type === 'multi' && Array.isArray(actuelle) ? (actuelle as string[]) : []));
  const [libre, setLibre] = useState('');
  const [attente, setAttente] = useState(false);
  const [prop, setProp] = useState<Proposition | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => { setErreur(null); }, [saisie, coches]);

  const demanderAuCoach = async (texte: string) => {
    setAttente(true); setProp(null); setErreur(null);
    try {
      const res = await fetch('/api/entretien', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ questionId: q.id, texte }) });
      const json = await res.json();
      if (!res.ok) setErreur(json.erreur ?? 'Le coach ne répond pas, utilise les boutons.');
      else setProp(json.valeur === null ? { valeur: null, message: json.message } : { valeur: json.valeur, libelle: json.libelle, message: json.message });
    } catch {
      setErreur('Le coach ne répond pas, vérifie ta connexion ou utilise les boutons.');
    } finally {
      setAttente(false);
    }
  };

  const nombreValide = q.type === 'nombre' && saisie.trim() !== '' && Number.isFinite(Number(saisie.replace(/\s/g, '').replace(',', '.')));

  return (
    <div className="card grid" style={{ gap: 12 }}>
      <div className="msg coach"><b>{q.texte}</b>{q.aide && <span className="small" style={{ display: 'block', marginTop: 6 }}>💡 {q.aide}</span>}</div>

      {q.type === 'mois' && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); valider(q, Number(saisie)); }}>
          <select className="liste" aria-label={q.texte} value={saisie} onChange={(e) => setSaisie(e.target.value)}>
            {MOIS_LONGS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
          </select>
          <button type="submit" className="btn">Valider</button>
        </form>
      )}
      {q.type === 'materiel' && <EditeurMateriel initial={defaut as LigneMateriel[]} valider={(l) => valider(q, l)} />}
      {q.type === 'choix' && (
        <div className="row">{q.options.map((o) => <button key={o.v} type="button" className={`btn ${actuelle === o.v ? '' : 'sec'}`} onClick={() => valider(q, o.v)}>{o.l}</button>)}</div>
      )}
      {q.type === 'oui-non' && (
        <div className="row">
          <button type="button" className="btn sec" onClick={() => valider(q, true)}>Oui</button>
          <button type="button" className="btn sec" onClick={() => valider(q, false)}>Non, pas encore</button>
        </div>
      )}
      {q.type === 'multi' && (
        <>
          <div className="row">
            {q.options.map((o) => {
              const on = coches.includes(o.v);
              return <button key={o.v} type="button" aria-pressed={on} className={`btn ${on ? '' : 'sec'}`} onClick={() => setCoches(on ? coches.filter((x) => x !== o.v) : [...coches, o.v])}>{on ? '✓ ' : ''}{o.l}</button>;
            })}
          </div>
          <div><button type="button" className="btn" disabled={!coches.length} onClick={() => valider(q, coches)}>Valider</button></div>
        </>
      )}
      {q.type === 'nombre' && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (nombreValide) valider(q, saisie); }}>
          {estCleListe(q.id) ? (
            <ListeNombre valeur={nombreValide ? Number(saisie.replace(/\s/g, '').replace(',', '.')) : Number(defaut)} valeurs={LISTES[q.id]}
              onChange={(v) => setSaisie(String(v))} onInvalide={() => setSaisie('')} format={(v) => libelleValeur(q, v)} min={q.min} max={q.max} />
          ) : (
            <>
              <input inputMode="decimal" aria-label={q.texte} value={saisie} onChange={(e) => setSaisie(e.target.value)} style={{ width: 160 }} />
              <span className="mut">{q.unite}</span>
            </>
          )}
          <button type="submit" className="btn" disabled={!nombreValide}>Valider</button>
          <button type="button" className="btn sec" onClick={() => valider(q, defaut, `Je mets le repère : ${libelleValeur(q, defaut)}. Tu pourras le changer quand tu en sauras plus.`)}>Je ne sais pas, prends le repère ({libelleValeur(q, defaut)})</button>
        </form>
      )}
      {q.type === 'nombre' && saisie.trim() !== '' && nombreValide && (() => {
        const n = Number(saisie.replace(/\s/g, '').replace(',', '.'));
        return n < q.min || n > q.max ? <p className="small" style={{ color: 'var(--berry)', margin: 0 }}>Entre {q.min.toLocaleString('fr-FR')} et {q.max.toLocaleString('fr-FR')} {q.unite}, s’il te plaît.</p> : null;
      })()}
      {q.type === 'texte' && (
        <>
          {q.court
            ? <input aria-label={q.texte} value={saisie} onChange={(e) => setSaisie(e.target.value)} maxLength={80} />
            : <textarea aria-label={q.texte} rows={5} value={saisie} onChange={(e) => setSaisie(e.target.value)} maxLength={2000} />}
          <div className="row">
            <button type="button" className="btn" disabled={!saisie.trim() && !q.facultatif} onClick={() => valider(q, saisie)}>{saisie.trim() ? 'Valider' : 'Passer'}</button>
            {!q.court && <button type="button" className="btn sec" disabled={saisie.trim().length < 15 || attente} onClick={() => demanderAuCoach(saisie)}>{attente ? 'Le coach relit…' : 'Faire mettre au propre par le coach'}</button>}
          </div>
        </>
      )}

      {q.type !== 'texte' && q.type !== 'materiel' && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (libre.trim()) demanderAuCoach(libre); }} style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <input aria-label="Répondre avec mes mots" placeholder="Ou réponds avec tes mots, le coach comprend…" value={libre} onChange={(e) => setLibre(e.target.value)} maxLength={500} style={{ flex: 1, minWidth: 200 }} />
          <button type="submit" className="btn sec" disabled={!libre.trim() || attente}>{attente ? 'Le coach réfléchit…' : 'Envoyer'}</button>
        </form>
      )}

      {erreur && <p className="small" style={{ color: 'var(--berry)', margin: 0 }}>{erreur}</p>}
      {prop && (
        <div className="msg coach">
          <span style={{ whiteSpace: 'pre-wrap' }}>{prop.message}</span>
          {prop.valeur !== null && 'libelle' in prop && (
            <>
              <span className="small" style={{ display: 'block', marginTop: 8 }}>Je retiens : <b style={{ whiteSpace: 'pre-wrap' }}>{prop.libelle}</b></span>
              <div className="row" style={{ marginTop: 8 }}>
                <button type="button" className="btn sm" onClick={() => valider(q, prop.valeur, prop.message)}>C’est bon</button>
                <button type="button" className="btn sec sm" onClick={() => { if (q.type === 'texte') setSaisie(String(prop.valeur)); setProp(null); }}>{q.type === 'texte' ? 'Je retouche le texte' : 'Non, je corrige'}</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
