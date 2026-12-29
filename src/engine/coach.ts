/**
 * Coach : repère les mois où la trésorerie fond et chiffre les actions pour les passer.
 * Tous les chiffres viennent du moteur ; l'IA ne fait que les commenter.
 */
import { calculer, type ResultatPrevisionnel } from './calcul';
import { ACTIONS_COACH, COEF_SCENARIO, MOIS_COURTS, MOIS_LONGS } from './references';
import type { ActionCoach, Projet } from './types';

export interface PeriodeDifficile {
  /** Index de mois d'exercice (année 1) de début et de fin. */
  debut: number;
  fin: number;
  /** Perte de trésorerie cumulée sur la période (négatif). */
  perte: number;
  libelle: string;
}

export interface PropositionCoach {
  action: ActionCoach;
  retenue: boolean;
  caAnnuel: number;
  gainNetAnnuel: number; // marge − charges − amortissement de l'investissement
  gainSurPeriode: number;
  moisConcernes: string[];
}

export interface DiagnosticCoach {
  flux: number[]; // 12 mois de l'année 1
  pireMois: number;
  periode: PeriodeDifficile | null;
  explication: string;
  /** La même chose pour le dossier du banquier, sans tutoiement. */
  explicationBanquier: string;
  propositions: PropositionCoach[];
  /** Trésorerie de fin d'année 1 sans puis avec les actions retenues. */
  tresorerieFinSansActions: number;
  tresorerieFinAvecActions: number;
}

/** Plus longue (en perte cumulée) suite de mois consécutifs où la trésorerie baisse. */
export function periodeLaPlusDifficile(flux: number[], calendaires: number[]): PeriodeDifficile | null {
  let best: PeriodeDifficile | null = null;
  let cur: { debut: number; fin: number; perte: number } | null = null;
  flux.forEach((v, i) => {
    if (v < 0) {
      cur = cur ? { ...cur, fin: i, perte: cur.perte + v } : { debut: i, fin: i, perte: v };
      if (!best || cur.perte < best.perte) best = { ...cur, libelle: '' };
    } else cur = null;
  });
  if (!best) return null;
  const b = best as PeriodeDifficile;
  const debut = MOIS_LONGS[calendaires[b.debut]];
  b.libelle = b.debut === b.fin ? `en ${debut}` : `${/^[aeiouy]/i.test(debut) ? 'd’' : 'de '}${debut} à ${MOIS_LONGS[calendaires[b.fin]]}`;
  return b;
}

export function diagnostic(projet: Projet, r: ResultatPrevisionnel = calculer(projet)): DiagnosticCoach {
  const annee1 = r.mois.slice(0, 12);
  const flux = annee1.map((m) => m.flux);
  const cal = annee1.map((m) => m.calendaire);
  const pireMois = flux.indexOf(Math.min(...flux));
  const sans = projet.actionsCoach.length ? calculer({ ...projet, actionsCoach: [] }) : r;
  // La période difficile se mesure sans les actions, pour que le classement reste stable.
  const periode = periodeLaPlusDifficile(sans.mois.slice(0, 12).map((m) => m.flux), cal);

  let explication: string;
  let explicationBanquier = 'La trésorerie ne baisse sur aucun mois de l’année 1.';
  if (!periode) {
    explication = 'Aucun mois ne fait baisser ta trésorerie sur l’année 1.';
  } else {
    const pm = annee1[pireMois];
    const pourquoi = pm.ca < 1000
      ? 'le point de vente est fermé, mais le loyer, la mensualité et ta rémunération tombent quand même'
      : 'le chiffre ne couvre plus tes charges fixes';
    explication = `Attention, ${periode.libelle} ça va être chaud : ta trésorerie fond de ${eur(-periode.perte)} sur la période. Le pire mois est ${MOIS_LONGS[pm.calendaire]} (${eur(flux[pireMois])}) : ${pourquoi}.`;
    if (projet.etePourri) explication += ' Avec un été pourri, la saison ne constitue plus la réserve de l’hiver.';
    const pourquoiB = pm.ca < 1000 ? 'point de vente fermé, charges fixes et remboursements maintenus' : 'chiffre d’affaires inférieur aux charges fixes';
    explicationBanquier = `Activité saisonnière : la trésorerie baisse ${periode.libelle} (−${eur(-periode.perte)} sur la période). Mois le plus faible : ${MOIS_LONGS[pm.calendaire]} (${eur(flux[pireMois])}), ${pourquoiB}.`;
  }

  const coef = COEF_SCENARIO[projet.scenario];
  const moisPeriode = periode ? Array.from({ length: periode.fin - periode.debut + 1 }, (_, k) => periode.debut + k) : [];
  const propositions = ACTIONS_COACH.map<PropositionCoach>((action) => {
    const marge = cal.map((c) => action.caCalendaire[c] * coef * (1 - action.tauxMatiere) - action.chargesCalendaire[c]);
    return {
      action,
      retenue: projet.actionsCoach.includes(action.id),
      caAnnuel: action.caCalendaire.reduce((s, v) => s + v, 0) * coef,
      gainNetAnnuel: marge.reduce((s, v) => s + v, 0) - action.investissement / 5,
      gainSurPeriode: moisPeriode.reduce((s, i) => s + marge[i], 0),
      moisConcernes: cal.filter((c) => action.caCalendaire[c] > 0).map((c) => MOIS_COURTS[c]),
    };
  }).sort((x, y) => y.gainSurPeriode - x.gainSurPeriode || y.gainNetAnnuel - x.gainNetAnnuel);

  return {
    flux,
    pireMois,
    periode,
    explication,
    explicationBanquier,
    propositions,
    tresorerieFinSansActions: sans.mois[11].tresorerieFin,
    tresorerieFinAvecActions: r.mois[11].tresorerieFin,
  };
}

export function basculerAction(projet: Projet, id: string): Projet {
  const actionsCoach = projet.actionsCoach.includes(id) ? projet.actionsCoach.filter((x) => x !== id) : [...projet.actionsCoach, id];
  return { ...projet, actionsCoach };
}

const eur = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;
