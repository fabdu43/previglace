'use client';
import { useState } from 'react';
import type { Projet } from '@/engine';
import { TexteCoach } from './TexteCoach';

type Msg = { role: 'user' | 'assistant'; content: string };

const SUGGESTIONS = [
  'Qu’est-ce que mon banquier va regarder en premier ?',
  'Ma machine à glace italienne d’occasion, c’est un problème ?',
  'Comment passer l’hiver sans toucher à ma trésorerie ?',
  'Rédige la partie « Le porteur de projet » à partir de mes chiffres.',
];

export function Assistant({ projet }: { projet: Projet }) {
  const [msgs, setMsgs] = useState<Msg[]>([
    { role: 'assistant', content: 'Salut, je suis ton coach. Je connais tous les chiffres de ton prévisionnel. Pose-moi ta question.' },
  ]);
  const [saisie, setSaisie] = useState('');
  const [attente, setAttente] = useState(false);

  async function envoyer(texte: string) {
    if (!texte.trim() || attente) return;
    const suite: Msg[] = [...msgs, { role: 'user', content: texte.trim() }];
    setMsgs(suite);
    setSaisie('');
    setAttente(true);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // Le premier message d'accueil est local : on ne l'envoie pas.
        body: JSON.stringify({ projet, messages: suite.slice(1).slice(-20) }),
      });
      const data = await res.json();
      setMsgs([...suite, { role: 'assistant', content: data.texte ?? data.erreur ?? 'Pas de réponse.' }]);
    } catch {
      setMsgs([...suite, { role: 'assistant', content: 'Connexion impossible, réessaie.' }]);
    } finally {
      setAttente(false);
    }
  }

  return (
    <div className="card">
      <h2>Ton coach IA</h2>
      <p className="small mut">Il lit les chiffres calculés par le moteur et les commente. Il ne fait jamais les calculs lui-même.</p>
      <div className="chat" aria-live="polite">
        {msgs.map((m, i) => <div key={i} className={`msg ${m.role === 'user' ? 'me' : 'ai'}`}>{m.role === 'assistant' ? <TexteCoach texte={m.content} /> : m.content}</div>)}
        {attente && <div className="msg ai">…</div>}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        {SUGGESTIONS.map((s) => <button key={s} type="button" className="btn sec sm" onClick={() => envoyer(s)} disabled={attente}>{s}</button>)}
      </div>
      <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); envoyer(saisie); }}>
        <input value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="Ta question…" aria-label="Ta question" style={{ flex: 1 }} />
        <button className="btn" type="submit" disabled={attente || !saisie.trim()}>Envoyer</button>
      </form>
    </div>
  );
}
