/**
 * Bornes des champs numériques du projet, appliquées dans le navigateur (message à côté du champ)
 * et sur le serveur (un projet hors bornes n'est pas enregistré).
 */
import type { Projet } from './types';

export interface Borne { min: number; max: number; message: string }

const JOURS_MOIS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const BORNES = {
  panier: { min: 0.5, max: 50, message: 'Panier moyen entre 0,50 € et 50 €.' },
  caParJour: { min: 0, max: 50_000, message: 'Montant positif, 50 000 € par jour au maximum.' },
  clientsParJour: { min: 0, max: 5_000, message: 'Entre 0 et 5 000 clients par jour.' },
  euros: { min: 0, max: 10_000_000, message: 'Montant positif ou nul.' },
  eurosMois: { min: 0, max: 200_000, message: 'Montant positif ou nul, 200 000 € par mois au maximum.' },
  pctCA: { min: 0, max: 100, message: 'Pourcentage entre 0 et 100 %.' },
  tauxTva: { min: 0, max: 20, message: 'Taux de TVA entre 0 et 20 %.' },
  tauxMatiere: { min: 0, max: 90, message: 'Coût matière entre 0 et 90 % du CA.' },
  croissance: { min: -50, max: 100, message: 'Entre −50 % et +100 %.' },
  inflation: { min: -10, max: 30, message: 'Entre −10 % et +30 %.' },
  dureeAmort: { min: 1, max: 50, message: 'Entre 1 et 50 ans.' },
  capacite: { min: 0, max: 5_000, message: 'Entre 0 et 5 000 portions par heure.' },
  tauxPret: { min: 0, max: 20, message: 'Taux entre 0 et 20 %.' },
  dureePret: { min: 1, max: 360, message: 'Entre 1 et 360 mois.' },
  differe: { min: 0, max: 60, message: 'Entre 0 et 60 mois.' },
  etp: { min: 0, max: 100, message: 'Entre 0 et 100 personnes.' },
} satisfies Record<string, Borne>;

/** Nombre de jours du mois d'exercice i (0 = premier mois). */
export function joursDuMois(moisDebut: number, i: number): number {
  return JOURS_MOIS[(moisDebut - 1 + i) % 12];
}

export function borneJours(moisDebut: number, i: number): Borne {
  const n = joursDuMois(moisDebut, i);
  return { min: 0, max: n, message: `Entre 0 et ${n} jours ce mois-ci.` };
}

export function horsBorne(v: unknown, b: Borne): boolean {
  return typeof v !== 'number' || !Number.isFinite(v) || v < b.min - 1e-9 || v > b.max + 1e-9;
}

/** Liste des champs hors bornes (vide si tout est correct). */
export function erreursProjet(p: Projet): string[] {
  const e: string[] = [];
  const v = (val: unknown, b: Borne, ou: string, k = 1) => { if (horsBorne(typeof val === 'number' ? val * k : val, b)) e.push(`${ou} : ${b.message}`); };
  const md = p.moisDebut;
  if (!Number.isInteger(md) || md < 1 || md > 12) e.push('Début de l’exercice : mois invalide.');
  v(p.tauxMatiere, BORNES.tauxMatiere, 'Coût matière', 100);
  p.croissance?.forEach((c, i) => v(c, BORNES.croissance, `Croissance année ${i + 2}`, 100));
  v(p.inflationCharges, BORNES.inflation, 'Hausse des charges', 100);
  for (const pdv of p.pointsDeVente ?? []) {
    const n = pdv.nom || 'Point de vente';
    pdv.joursPresence.forEach((j, i) => v(j, borneJours(md, i), `${n}, jours de présence (mois ${i + 1})`));
    if (pdv.ca.kind === 'frequentation') {
      v(pdv.ca.panierMoyenTTC, BORNES.panier, `${n}, panier moyen`);
      pdv.ca.clientsParJour.forEach((c, i) => v(c, BORNES.clientsParJour, `${n}, clients par jour (mois ${i + 1})`));
    } else {
      v(pdv.ca.caParJourTTC, BORNES.caParJour, `${n}, CA par jour`);
    }
    if (pdv.emplacement.fixeMensuel !== undefined) v(pdv.emplacement.fixeMensuel, BORNES.eurosMois, `${n}, loyer`);
    if (pdv.emplacement.parJour !== undefined) v(pdv.emplacement.parJour, BORNES.caParJour, `${n}, droit de place`);
    if (pdv.emplacement.pctCA !== undefined) v(pdv.emplacement.pctCA, BORNES.pctCA, `${n}, redevance`, 100);
    if (pdv.fraisParJour !== undefined) v(pdv.fraisParJour, BORNES.caParJour, `${n}, frais par jour`);
    v(pdv.tauxTva, BORNES.tauxTva, `${n}, TVA`, 100);
  }
  for (const inv of p.investissements ?? []) {
    v(inv.montant, BORNES.euros, `${inv.libelle}, montant`);
    v(inv.dureeAmortAns, BORNES.dureeAmort, `${inv.libelle}, amortissement`);
    if (inv.equipement?.capaciteParHeure !== undefined) v(inv.equipement.capaciteParHeure, BORNES.capacite, `${inv.libelle}, capacité`);
    if (inv.equipement?.contratEntretienAnnuel !== undefined) v(inv.equipement.contratEntretienAnnuel, BORNES.euros, `${inv.libelle}, contrat d’entretien`);
  }
  for (const b of p.autresBesoins ?? []) v(b.montant, BORNES.euros, b.libelle);
  v(p.financement.apport, BORNES.euros, 'Apport');
  v(p.financement.subventions, BORNES.euros, 'Subventions');
  for (const pr of p.financement.prets) {
    if (pr.montant !== null) v(pr.montant, BORNES.euros, `${pr.libelle}, montant`);
    v(pr.tauxAnnuel, BORNES.tauxPret, `${pr.libelle}, taux`, 100);
    v(pr.dureeMois, BORNES.dureePret, `${pr.libelle}, durée`);
    if (pr.differeMois !== undefined) v(pr.differeMois, BORNES.differe, `${pr.libelle}, différé`);
  }
  v(p.personnel.remunerationDirigeant, BORNES.eurosMois, 'Rémunération du dirigeant');
  v(p.personnel.coutMensuelEtp, BORNES.eurosMois, 'Coût d’un salarié');
  p.personnel.etp.forEach((x, i) => v(x, BORNES.etp, `Salariés (mois ${i + 1})`));
  for (const c of p.chargesFixes ?? []) c.mensuel.forEach((x, i) => v(x, BORNES.eurosMois, `${c.libelle} (mois ${i + 1})`));
  return e;
}
