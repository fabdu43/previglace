'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Assistant } from '@/components/Assistant';
import { Coach } from '@/components/Coach';
import { Dossier } from '@/components/Dossier';
import { Entretien } from '@/components/Entretien';
import { Hypotheses } from '@/components/Hypotheses';
import { Previsionnel } from '@/components/Previsionnel';
import { BoutonDeconnexion } from '@/app/(compte)/Formulaires';
import { calculer, controlesBanquier, diagnostic, type Projet } from '@/engine';
import { CLE_DIAGNOSTIC } from '@/app/diagnostic/Questionnaire';
import { FORMULES, type Formule } from '@/lib/formules';
import { completerProjet } from '@/lib/projet';
import { Interview } from '@/components/Interview';
import { BLOCS_INTERVIEW, lireInterview } from '@/lib/interview/interview';
import { useProjet, type EtatSauvegarde } from '@/lib/useProjet';

const interviewTerminee = (p: Projet) => BLOCS_INTERVIEW.every((b) => lireInterview(p).blocs[b.id] === 'fait');

const ONGLETS = [
  ['interview', 'Interview avec le coach'],
  ['entretien', 'Questionnaire rapide'],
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

export function Espace({ enLigne, expireLe, formule, lienVisio, nomInscription }: { enLigne?: { id: string; projet: Projet }; expireLe?: string; formule?: Formule; lienVisio?: string; nomInscription?: string }) {
  const { projet, setProjet, maj, reinitialiser, sauvegarde, erreurs } = useProjet(enLigne);
  const [diagGratuit, setDiagGratuit] = useState<Projet | null>(null);
  useEffect(() => {
    try {
      const brut = localStorage.getItem(CLE_DIAGNOSTIC);
      if (brut) setDiagGratuit(completerProjet(JSON.parse(brut)));
    } catch {
      /* rien à reprendre */
    }
  }, []);
  const exemple = projet.nom === 'Les Glaces de Léa';
  const [onglet, setOnglet] = useState<Onglet>(() => (enLigne ? (interviewTerminee(projet) ? 'previsionnel' : 'interview') : 'previsionnel'));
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
            {sauvegarde === 'erreur' && erreurs.length ? `Non enregistré : ${erreurs[0]}` : LIBELLE_SAUVEGARDE[sauvegarde]}
          </span>
          {enLigne ? (
            <>
              <button type="button" className="btn sec sm noprint" onClick={() => {
                if (confirm('Recommencer à zéro ? Tout ton projet sera effacé : réponses, interview avec le coach, chiffres et textes du dossier. Cette action ne peut pas être annulée.')) { reinitialiser(); setOnglet('interview'); }
              }} aria-label="Recommencer à zéro"><span className="lib-long">Recommencer à zéro</span><span className="lib-court" aria-hidden>À zéro</span></button>
              <BoutonDeconnexion />
            </>
          ) : (
            <button type="button" className="btn sec sm noprint" onClick={() => { if (confirm('Revenir au projet d’exemple ? Tes modifications seront perdues.')) reinitialiser(); }}>
              Revenir à l’exemple
            </button>
          )}
        </div>
      </header>
      <main className="wrap" style={{ paddingBottom: 60 }}>
        {exemple && diagGratuit && (
          <div className="al ok noprint" style={{ marginTop: 12 }}>
            <span className="pastille" aria-hidden />
            <div style={{ flex: 1 }}><b>Tu as fait le diagnostic gratuit.</b><span className="small">Reprends tes réponses comme point de départ : l’entretien continuera là où le diagnostic s’est arrêté.</span></div>
            <button type="button" className="btn sm" onClick={() => { setProjet(diagGratuit); localStorage.removeItem(CLE_DIAGNOSTIC); setDiagGratuit(null); setOnglet('interview'); }}>Reprendre mon diagnostic</button>
          </div>
        )}
        {enLigne && exemple && !diagGratuit && (
          <div className="al attention noprint" style={{ marginTop: 12 }}>
            <span className="pastille" aria-hidden />
            <div><b>Ton espace démarre avec le projet d’exemple de Léa.</b><span className="small">Réponds aux questions de l’entretien : tes réponses remplacent ses chiffres par les tiens. Tout est enregistré automatiquement.</span></div>
          </div>
        )}
        {formule && FORMULES[formule].visio && (
          <div className="al ok noprint" style={{ marginTop: 12 }}>
            <span className="pastille" aria-hidden />
            <div style={{ flex: 1 }}><b>Formule {FORMULES[formule].nom} : tes visios avec un expert glacier</b><span className="small">Réserve ton créneau quand ton prévisionnel est bien avancé, pour en tirer le maximum.</span></div>
            {lienVisio && <a className="btn sm" href={lienVisio} target="_blank" rel="noopener noreferrer">Réserver ma visio</a>}
          </div>
        )}
        <nav className="tabs" aria-label="Sections">
          {ONGLETS.map(([k, l]) => <button key={k} type="button" aria-pressed={onglet === k} onClick={() => setOnglet(k)}>{l}</button>)}
        </nav>
        {onglet === 'interview' && <Interview projet={projet} setProjet={setProjet} r={r} alertes={alertes} aller={setOnglet} />}
        {onglet === 'entretien' && <Entretien projet={projet} setProjet={setProjet} r={r} alertes={alertes} aller={setOnglet} nomInscription={nomInscription} />}
        {onglet === 'previsionnel' && <Previsionnel projet={projet} maj={maj} r={r} alertes={alertes} />}
        {onglet === 'hypotheses' && <Hypotheses projet={projet} maj={maj} />}
        {onglet === 'coach' && <Coach projet={projet} setProjet={setProjet} r={r} d={d} />}
        {onglet === 'assistant' && <Assistant projet={projet} />}
        {onglet === 'dossier' && <Dossier projet={projet} maj={maj} r={r} alertes={alertes} d={d} nomInscription={nomInscription} />}
        {expireLe && (
          <p className="small mut noprint" style={{ marginTop: 30 }}>
            {formule && <>Formule {FORMULES[formule].nom}. </>}Ton accès est ouvert jusqu’au {new Date(expireLe).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}.
            {formule && formule !== 'accompagnement' && <> <Link href="/paiement">Passer à la formule supérieure</Link> (ce que tu as payé est déduit).</>}
          </p>
        )}
      </main>
    </>
  );
}
