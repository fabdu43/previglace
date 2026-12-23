'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Assistant } from '@/components/Assistant';
import { Coach } from '@/components/Coach';
import { Dossier } from '@/components/Dossier';
import { Hypotheses } from '@/components/Hypotheses';
import { Previsionnel } from '@/components/Previsionnel';
import { deconnecter } from '@/app/(compte)/actions';
import { calculer, controlesBanquier, diagnostic, type Projet } from '@/engine';
import { useProjet, type EtatSauvegarde } from '@/lib/useProjet';

const ONGLETS = [
  ['previsionnel', 'Prévisionnel'],
  ['hypotheses', 'Mes hypothèses'],
  ['coach', 'Coach : mois difficiles'],
  ['assistant', 'Poser une question'],
  ['dossier', 'Dossier banque'],
] as const;

type Onglet = (typeof ONGLETS)[number][0];

const LIBELLE_SAUVEGARDE: Record<EtatSauvegarde, string> = {
  local: 'Mode démo : enregistré dans ce navigateur',
  enregistre: 'Enregistré',
  'en-cours': 'Enregistrement…',
  erreur: 'Échec de l’enregistrement, vérifie ta connexion',
};

export function Espace({ enLigne, expireLe }: { enLigne?: { id: string; projet: Projet }; expireLe?: string }) {
  const { projet, setProjet, maj, reinitialiser, sauvegarde } = useProjet(enLigne);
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
          <span className={`small noprint ${sauvegarde === 'erreur' ? '' : 'mut'}`} role="status" style={sauvegarde === 'erreur' ? { color: 'var(--berry)' } : undefined}>
            {LIBELLE_SAUVEGARDE[sauvegarde]}
          </span>
          {enLigne ? (
            <form action={deconnecter} className="noprint"><button type="submit" className="btn sec sm">Me déconnecter</button></form>
          ) : (
            <button type="button" className="btn sec sm noprint" onClick={() => { if (confirm('Revenir au projet d’exemple ? Tes modifications seront perdues.')) reinitialiser(); }}>
              Revenir à l’exemple
            </button>
          )}
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 60 }}>
        {enLigne && projet.nom === 'Les Glaces de Léa' && (
          <div className="al attention noprint" style={{ marginTop: 12 }}>
            <span className="pastille" aria-hidden />
            <div><b>Ton espace démarre avec le projet d’exemple de Léa.</b><span className="small">Remplace ses chiffres par les tiens dans « Mes hypothèses » : tout est enregistré automatiquement.</span></div>
          </div>
        )}
        <nav className="tabs" aria-label="Sections">
          {ONGLETS.map(([k, l]) => <button key={k} type="button" aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>)}
        </nav>
        {onglet === 'previsionnel' && <Previsionnel projet={projet} maj={maj} r={r} alertes={alertes} />}
        {onglet === 'hypotheses' && <Hypotheses projet={projet} maj={maj} />}
        {onglet === 'coach' && <Coach projet={projet} setProjet={setProjet} r={r} d={d} />}
        {onglet === 'assistant' && <Assistant projet={projet} />}
        {onglet === 'dossier' && <Dossier projet={projet} maj={maj} r={r} alertes={alertes} d={d} />}
        {expireLe && <p className="small mut noprint" style={{ marginTop: 30 }}>Ton accès est ouvert jusqu’au {new Date(expireLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>}
      </main>
    </>
  );
}
