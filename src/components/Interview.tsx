'use client';
import { useEffect, useRef, useState } from 'react';
import type { Alerte, Projet, ResultatPrevisionnel } from '@/engine';
import { lireReponses, materielActuel, questionParId, repondre } from '@/lib/entretien';
import { keur } from '@/lib/format';
import { BLOCS_INTERVIEW, lireInterview } from '@/lib/interview/interview';
import { libelleMateriel, type LigneMateriel } from '@/lib/materiel';
import { EditeurMateriel } from '@/components/EditeurMateriel';

/* Dictée vocale du navigateur (Chrome, Edge, Safari) : l'API n'est pas dans les types TypeScript standard. */
type Reconnaissance = {
  lang: string; continuous: boolean; interimResults: boolean;
  start: () => void; stop: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
};
function creerReconnaissance(): Reconnaissance | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Reconnaissance; webkitSpeechRecognition?: new () => Reconnaissance };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return C ? new C() : null;
}

/** Met en gras les passages entre **…** (le coach s'en sert pour la question posée). */
function avecGras(t: string) {
  return t.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith('**') && x.endsWith('**') && x.length > 4 ? <b key={i}>{x.slice(2, -2)}</b> : x));
}

/** Interview menée par le coach IA : conversation libre, chaque message est enregistré, le moteur recalcule. */
export function Interview({ projet, setProjet, r, alertes, aller }: {
  projet: Projet;
  setProjet: (p: Projet) => void;
  r: ResultatPrevisionnel;
  alertes: Alerte[];
  aller: (onglet: 'previsionnel' | 'dossier') => void;
}) {
  const iv = lireInterview(projet);
  const [saisie, setSaisie] = useState('');
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [widget, setWidget] = useState<'materiel' | null>(null);
  const [ecoute, setEcoute] = useState(false);
  const [dicteeDispo, setDicteeDispo] = useState(true);
  const reco = useRef<Reconnaissance | null>(null);
  const base = useRef('');
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => { setDicteeDispo(!!creerReconnaissance()); }, []);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest' }); }, [iv.messages.length, attente]);

  const envoyer = async (p: Projet) => {
    setAttente(true); setErreur(null); setWidget(null);
    try {
      const res = await fetch('/api/interview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ projet: p }) });
      // La réponse peut commencer par des espaces (signal de vie pendant que le coach réfléchit).
      const json = await res.text().then((t) => JSON.parse(t.trim())).catch(() => ({}));
      if (json.projet) setProjet(json.projet);
      if (!res.ok || (json.statut && json.statut !== 200) || !json.texte) setErreur(json.erreur ?? 'Le coach ne répond pas. Ta réponse est enregistrée, réessaie.');
      else if (json.widget === 'materiel') setWidget('materiel');
    } catch {
      setErreur('Pas de connexion. Ta réponse est gardée, réessaie dans un instant.');
    } finally {
      setAttente(false);
    }
  };

  const ajouterEtEnvoyer = (texte: string, p: Projet = projet) => {
    const t = texte.trim();
    if (!t || attente) return;
    arreterDictee();
    const i = lireInterview(p);
    const nouveau: Projet = { ...p, interview: { ...i, messages: [...i.messages, { r: 'u', t }] } };
    setProjet(nouveau); // gardé tout de suite (sauvegarde automatique), et enregistré aussi par le serveur
    setSaisie('');
    void envoyer(nouveau);
  };

  const arreterDictee = () => { reco.current?.stop(); setEcoute(false); };
  const dicter = () => {
    if (ecoute) { arreterDictee(); return; }
    const rec = creerReconnaissance();
    if (!rec) { setDicteeDispo(false); return; }
    rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = true;
    base.current = saisie ? `${saisie.trim()} ` : '';
    rec.onresult = (e) => {
      let finals = '';
      let provisoire = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finals += res[0].transcript;
        else provisoire += res[0].transcript;
      }
      setSaisie(`${base.current}${finals}${provisoire}`);
    };
    rec.onerror = (e) => { if (e.error === 'not-allowed') setErreur('Autorise le micro dans ton navigateur pour dicter.'); setEcoute(false); };
    rec.onend = () => setEcoute(false);
    reco.current = rec;
    rec.start();
    setEcoute(true);
  };

  const dernier = iv.messages[iv.messages.length - 1];
  const enSuspens = !attente && dernier?.r === 'u';
  const tresoMin = Math.min(...r.mois.slice(0, 12).map((m) => m.tresorerieFin));
  const pointsFaibles = alertes.filter((a) => a.gravite !== 'ok').length;
  const plusTard = iv.questions.filter((q) => q.statut === 'plus-tard');
  const faits = BLOCS_INTERVIEW.filter((b) => iv.blocs[b.id] === 'fait').length;

  return (
    <div className="entretien">
      <section className="grid" style={{ gap: 14 }}>
        <div>
          <h2 style={{ marginBottom: 4 }}>Interview avec le coach</h2>
          <p className="mut small" style={{ margin: 0 }}>Le coach te pose les questions d’un banquier, une par une, et te dit franchement quand quelque chose ne tient pas. Chaque message est enregistré : tu peux partir et reprendre quand tu veux.</p>
        </div>

        <div className="card grid" style={{ gap: 10 }} aria-live="polite">
          {iv.messages.length === 0 && !attente && (
            <div className="grid" style={{ gap: 10 }}>
              <p style={{ margin: 0 }}>🎙️ <b>Astuce :</b> tu peux répondre à voix haute avec le bouton micro. Relis le texte avant d’envoyer : avec l’accent, un mot ou un chiffre peut être mal compris.</p>
              <div><button type="button" className="btn" onClick={() => ajouterEtEnvoyer('Bonjour, je suis prêt à commencer.')}>Commencer l’interview</button></div>
            </div>
          )}
          {iv.messages.map((m, i) => (
            <div key={i} className={`msg ${m.r === 'c' ? 'ai' : 'me'}`}>{m.r === 'c' ? avecGras(m.t) : m.t}</div>
          ))}
          {attente && <div className="msg ai" role="status"><span className="spinner" aria-hidden /> Le coach réfléchit et met ton prévisionnel à jour…</div>}
          {widget === 'materiel' && !attente && (
            <div className="card">
              <EditeurMateriel initial={materielActuel(lireReponses(projet))} valider={(l: LigneMateriel[]) => {
                const q = questionParId('materiel');
                if (!q) return;
                ajouterEtEnvoyer(`J’ai vérifié et validé mon matériel : ${libelleMateriel(l)}.`, repondre(projet, q, l));
              }} />
            </div>
          )}
          {erreur && (
            <div className="al attention" role="alert"><span className="pastille" aria-hidden /><div>{erreur}{enSuspens && <> <button type="button" className="btn sec sm" onClick={() => envoyer(projet)}>Réessayer</button></>}</div></div>
          )}
          <div ref={fin} />
        </div>

        {iv.messages.length > 0 && (
          <form className="grid" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); ajouterEtEnvoyer(saisie); }}>
            <textarea aria-label="Ta réponse" rows={3} value={saisie} maxLength={4000} placeholder={ecoute ? 'Je t’écoute… parle normalement.' : 'Ta réponse (ou appuie sur le micro et parle)'}
              onChange={(e) => setSaisie(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ajouterEtEnvoyer(saisie); } }} />
            {ecoute && <p className="small" style={{ margin: 0, color: 'var(--berry)' }}>● Micro allumé. Quand tu as fini, arrête le micro, relis le texte et corrige si besoin, puis envoie.</p>}
            <div className="row">
              {dicteeDispo
                ? <button type="button" className={`btn ${ecoute ? '' : 'sec'}`} onClick={dicter} aria-pressed={ecoute}>{ecoute ? '⏹ Arrêter le micro' : '🎙️ Parler'}</button>
                : <span className="small mut">Dictée non disponible sur ce navigateur : sur téléphone, utilise le micro de ton clavier.</span>}
              <button type="submit" className="btn" disabled={!saisie.trim() || attente}>Envoyer</button>
            </div>
          </form>
        )}
      </section>

      <aside className="grid" style={{ gap: 14, alignContent: 'start' }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Ton projet en direct</h3>
          <div className="grid" style={{ gap: 8 }}>
            <div className="kpi"><span className="small">Budget de départ</span><div className="n">{keur(r.plan.totalBesoins)}</div></div>
            <div className="kpi"><span className="small">Chiffre d’affaires année 1</span><div className="n">{keur(r.annees[0].ca)}</div></div>
            <div className={`kpi ${tresoMin < 0 ? 'bad' : ''}`}><span className="small">Trésorerie au plus bas</span><div className="n">{keur(tresoMin)}</div></div>
            <div className={`kpi ${pointsFaibles ? 'bad' : ''}`}><span className="small">Points que le banquier va relever</span><div className="n">{pointsFaibles}</div></div>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button type="button" className="btn sec sm" onClick={() => aller('previsionnel')}>Voir le prévisionnel</button>
            <button type="button" className="btn sec sm" onClick={() => aller('dossier')}>Dossier banque</button>
          </div>
          <p className="small mut" style={{ marginBottom: 0 }}>Les chiffres sont calculés par le moteur de PréviGlace, pas par l’IA.</p>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Avancement ({faits}/{BLOCS_INTERVIEW.length})</h3>
          <ol className="etapes small">
            {BLOCS_INTERVIEW.map((b) => <li key={b.id} className={iv.blocs[b.id] === 'fait' ? 'fait' : iv.blocs[b.id] === 'en-cours' ? 'encours' : ''}>{b.titre}</li>)}
          </ol>
          {plusTard.length > 0 && (
            <>
              <p className="small" style={{ marginBottom: 4 }}><b>À reprendre plus tard</b></p>
              <ul className="small mut" style={{ margin: 0, paddingLeft: 18 }}>{plusTard.map((q) => <li key={q.id}>{q.texte}</li>)}</ul>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
