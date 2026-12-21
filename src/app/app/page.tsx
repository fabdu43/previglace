'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Assistant } from '@/components/Assistant';
import { Coach } from '@/components/Coach';
import { Dossier } from '@/components/Dossier';
import { Hypotheses } from '@/components/Hypotheses';
import { Previsionnel } from '@/components/Previsionnel';
import { calculer, controlesBanquier, diagnostic } from '@/engine';
import { useProjet } from '@/lib/useProjet';

const ONGLETS = [
  ['previsionnel', 'Prévisionnel'],
  ['hypotheses', 'Mes hypothèses'],
  ['coach', 'Coach : mois difficiles'],
  ['assistant', 'Poser une question'],
  ['dossier', 'Dossier banque'],
] as const;

type Onglet = (typeof ONGLETS)[number][0];

export default function Espace() {
  const { projet, setProjet, maj, reinitialiser } = useProjet();
  const [onglet, setOnglet] = useState<Onglet>('previsionnel');
  const r = useMemo(() => calculer(projet), [projet]);
  const alertes = useMemo(() => controlesBanquier(projet, r), [projet, r]);
  const d = useMemo(() => diagnostic(projet, r), [projet, r]);

  return (
    <>
      <header className="top">
        <div className="wrap">
          <Link href="/" className="logo">Prévi<span>Glace</span></Link>
          <span className="mut small">{projet.nom}</span>
          <span className="spacer" />
          <button type="button" className="btn sec sm noprint" onClick={() => { if (confirm('Revenir au projet d’exemple ? Tes modifications seront perdues.')) reinitialiser(); }}>
            Revenir à l’exemple
          </button>
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 60 }}>
        <nav className="tabs" aria-label="Sections">
          {ONGLETS.map(([k, l]) => <button key={k} type="button" aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>)}
        </nav>
        {onglet === 'previsionnel' && <Previsionnel projet={projet} maj={maj} r={r} alertes={alertes} />}
        {onglet === 'hypotheses' && <Hypotheses projet={projet} maj={maj} />}
        {onglet === 'coach' && <Coach projet={projet} setProjet={setProjet} r={r} d={d} />}
        {onglet === 'assistant' && <Assistant projet={projet} />}
        {onglet === 'dossier' && <Dossier projet={projet} maj={maj} r={r} alertes={alertes} d={d} />}
      </main>
    </>
  );
}
