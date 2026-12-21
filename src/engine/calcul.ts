/**
 * Moteur de prévisionnel : 36 mois calculés mois par mois, puis agrégés en
 * comptes de résultat, bilans et plan de trésorerie.
 *
 * Simplifications assumées en V1 (à valider avec un expert-comptable) :
 * - société à l'IS, calculs HT, flux de TVA non modélisés ;
 * - amortissements linéaires à partir du premier mois ;
 * - frais d'établissement passés en charges le premier mois ;
 * - stock constant (le stock initial reste à l'actif) ;
 * - subventions et apport en nature traités comme des fonds propres ;
 * - IS de l'année N payé au 4e mois de l'année N+1, déficits reportables ;
 * - le test « été pourri » ne touche que l'année 1.
 */
import { ACTIONS_COACH, COEF_SCENARIO, ETE_POURRI, IS, PROVISION_DEPANNAGE_ANNUELLE, MOIS_COURTS } from './references';
import type { ActionCoach, Investissement, Mensuel, PointDeVente, Pret, Projet } from './types';

export interface LigneMois {
  /** 0 à 35 */
  index: number;
  annee: 1 | 2 | 3;
  /** Mois calendaire 0 = janvier */
  calendaire: number;
  libelle: string;
  /** CA HT par point de vente (id) et pour les actions du coach (`coach`). */
  caParSource: Record<string, number>;
  ca: number;
  matiere: number;
  emplacement: number;
  /** Part de l'emplacement proportionnelle au CA (redevances en %). */
  emplacementVariable: number;
  chargesExternes: number; // emplacement compris
  personnel: number;
  dirigeant: number;
  fraisEtablissement: number;
  amortissements: number;
  interets: number;
  remboursementCapital: number;
  isPaye: number;
  /** Variation de trésorerie du mois. */
  flux: number;
  tresorerieFin: number;
}

export interface CompteResultat {
  annee: 1 | 2 | 3;
  ca: number;
  matiere: number;
  margeBrute: number;
  chargesExternes: number;
  personnel: number; // salariés + dirigeant
  fraisEtablissement: number;
  ebe: number;
  amortissements: number;
  resultatExploitation: number;
  interets: number;
  resultatAvantImpot: number;
  impot: number;
  resultatNet: number;
  caf: number;
  annuitesEmprunts: number; // capital + intérêts
}

export interface Bilan {
  annee: 1 | 2 | 3;
  immobilisationsNettes: number;
  depotsGarantie: number;
  stock: number;
  tresorerie: number;
  totalActif: number;
  capitauxPropres: number;
  dettesFinancieres: number;
  detteFiscale: number;
  totalPassif: number;
}

export interface LignePlan {
  libelle: string;
  montant: number;
}

export interface PlanFinancement {
  emplois: LignePlan[];
  totalBesoins: number;
  ressources: LignePlan[];
  totalRessources: number;
  /** Montant du prêt bancaire calculé automatiquement (0 si aucun). */
  pretCalcule: number;
  tresorerieInitiale: number;
}

export interface EcheancePret {
  interet: number;
  capital: number;
  restantDu: number;
}

export interface PretCalcule {
  libelle: string;
  montant: number;
  tauxAnnuel: number;
  dureeMois: number;
  mensualite: number;
  echeancier: EcheancePret[];
}

export interface SeuilRentabilite {
  /** CA HT annuel à atteindre pour couvrir toutes les charges (année 1). */
  caSeuil: number;
  tauxMargeSurCoutsVariables: number;
  /** Mois (libellé) où le CA cumulé dépasse le seuil, ou null. */
  moisAtteint: string | null;
}

export interface ResultatPrevisionnel {
  mois: LigneMois[];
  annees: CompteResultat[];
  bilans: Bilan[];
  plan: PlanFinancement;
  prets: PretCalcule[];
  seuil: SeuilRentabilite;
  /** Investissements réellement pris en compte (actions du coach incluses). */
  investissements: Investissement[];
  /** Charges de maintenance du matériel ajoutées automatiquement (HT/an). */
  chargesMateriel: LignePlan[];
}

const somme = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Convertit un tableau en mois calendaires (janvier = 0) en mois d'exercice. */
export function versExercice(calendaire: Mensuel, moisDebut: number): Mensuel {
  return Array.from({ length: 12 }, (_, i) => calendaire[(moisDebut - 1 + i) % 12]);
}

/** Échéancier à mensualités constantes, avec différé d'amortissement éventuel. */
export function echeancier(montant: number, tauxAnnuel: number, dureeMois: number, differeMois = 0, nbMois = 36): { mensualite: number; lignes: EcheancePret[] } {
  const r = tauxAnnuel / 12;
  const nAmort = Math.max(1, dureeMois - differeMois);
  const mensualite = montant <= 0 ? 0 : r === 0 ? montant / nAmort : (montant * r) / (1 - (1 + r) ** -nAmort);
  const lignes: EcheancePret[] = [];
  let du = montant;
  for (let m = 0; m < nbMois; m++) {
    if (du <= 1e-6 || m >= dureeMois) {
      lignes.push({ interet: 0, capital: 0, restantDu: 0 });
      continue;
    }
    const interet = du * r;
    const capital = m < differeMois ? 0 : Math.min(du, mensualite - interet);
    du -= capital;
    lignes.push({ interet, capital, restantDu: du });
  }
  return { mensualite, lignes };
}

function caTTCJour(pdv: PointDeVente, i: number): number {
  return pdv.ca.kind === 'frequentation' ? pdv.ca.clientsParJour[i] * pdv.ca.panierMoyenTTC : pdv.ca.caParJourTTC;
}

/** Investissements du projet + ceux des actions du coach retenues. */
export function investissementsEffectifs(projet: Projet): Investissement[] {
  const actions = actionsRetenues(projet);
  return [
    ...projet.investissements,
    ...actions
      .filter((a) => a.investissement > 0)
      .map<Investissement>((a) => ({
        id: `coach-${a.id}`,
        libelle: a.libelleInvestissement,
        montant: a.investissement,
        dureeAmortAns: 5,
        origine: 'coach',
      })),
  ];
}

export function actionsRetenues(projet: Projet): ActionCoach[] {
  return projet.actionsCoach.map((id) => ACTIONS_COACH.find((a) => a.id === id)).filter((a): a is ActionCoach => !!a);
}

/** Charges annuelles liées au matériel : contrats d'entretien et provisions de dépannage. */
export function chargesMateriel(invs: Investissement[]): LignePlan[] {
  const lignes: LignePlan[] = [];
  for (const inv of invs) {
    const eq = inv.equipement;
    if (!eq) continue;
    if (eq.contratEntretienAnnuel && eq.contratEntretienAnnuel > 0) {
      lignes.push({ libelle: `Contrat d’entretien : ${inv.libelle}`, montant: eq.contratEntretienAnnuel });
    } else if (eq.sav === 'inconnu' && ['machine-italienne', 'turbine', 'pasteurisateur'].includes(eq.type)) {
      lignes.push({ libelle: `Provision dépannage (pas de SAV) : ${inv.libelle}`, montant: PROVISION_DEPANNAGE_ANNUELLE });
    }
  }
  return lignes;
}

export function planFinancement(projet: Projet, invs = investissementsEffectifs(projet)): { plan: PlanFinancement; prets: Pret[] } {
  const emplois: LignePlan[] = [
    { libelle: 'Programme d’investissements', montant: somme(invs.map((x) => x.montant)) },
    ...projet.autresBesoins.map((b) => ({ libelle: b.libelle, montant: b.montant })),
  ];
  const totalBesoins = somme(emplois.map((e) => e.montant));
  const nature = somme(invs.filter((x) => x.enNature).map((x) => x.montant));
  const { apport, subventions } = projet.financement;
  const fixes = somme(projet.financement.prets.filter((p) => p.montant !== null).map((p) => p.montant as number));
  const pretCalcule = Math.max(0, totalBesoins - apport - nature - subventions - fixes);
  const prets = projet.financement.prets.map((p) => ({ ...p, montant: p.montant ?? pretCalcule }));
  const ressources: LignePlan[] = [
    { libelle: 'Apport personnel', montant: apport },
    ...(nature ? [{ libelle: 'Apport en nature', montant: nature }] : []),
    ...(subventions ? [{ libelle: 'Subventions', montant: subventions }] : []),
    ...prets.map((p) => ({ libelle: p.libelle, montant: p.montant as number })),
  ];
  const totalRessources = somme(ressources.map((r) => r.montant));
  const sortiesInitiales =
    somme(invs.filter((x) => !x.enNature).map((x) => x.montant)) +
    somme(projet.autresBesoins.filter((b) => b.nature !== 'tresorerie-demarrage').map((b) => b.montant));
  const tresorerieInitiale = apport + subventions + somme(prets.map((p) => p.montant as number)) - sortiesInitiales;
  return { plan: { emplois, totalBesoins, ressources, totalRessources, pretCalcule, tresorerieInitiale }, prets };
}

function impotSocietes(base: number): number {
  if (base <= 0) return 0;
  return Math.min(base, IS.plafondTauxReduit) * IS.tauxReduit + Math.max(0, base - IS.plafondTauxReduit) * IS.tauxNormal;
}

export function calculer(projet: Projet): ResultatPrevisionnel {
  const invs = investissementsEffectifs(projet);
  const { plan, prets: pretsBruts } = planFinancement(projet, invs);
  const prets: PretCalcule[] = pretsBruts.map((p) => {
    const e = echeancier(p.montant as number, p.tauxAnnuel, p.dureeMois, p.differeMois ?? 0);
    return { libelle: p.libelle, montant: p.montant as number, tauxAnnuel: p.tauxAnnuel, dureeMois: p.dureeMois, mensualite: e.mensualite, echeancier: e.lignes };
  });
  const chMat = chargesMateriel(invs);
  const chMatMensuel = somme(chMat.map((c) => c.montant)) / 12;
  const actions = actionsRetenues(projet);
  const coefScen = COEF_SCENARIO[projet.scenario];
  const pdvs = projet.pointsDeVente.filter((p) => p.actif);
  const [c2, c3] = projet.croissance;
  const croissance = [1, 1 + c2, (1 + c2) * (1 + c3)];
  const fraisEtab = somme(projet.autresBesoins.filter((b) => b.nature === 'frais-etablissement').map((b) => b.montant));

  const mois: LigneMois[] = [];
  const isAnnuel: number[] = [0, 0, 0];
  let tresorerie = plan.tresorerieInitiale;
  let deficitReportable = 0;
  const annees: CompteResultat[] = [];

  for (let y = 0; y < 3; y++) {
    const g = croissance[y];
    const infl = (1 + projet.inflationCharges) ** y;
    const lignesAnnee: LigneMois[] = [];
    for (let i = 0; i < 12; i++) {
      const m = y * 12 + i;
      const cal = (projet.moisDebut - 1 + i) % 12;
      const pourri = y === 0 && projet.etePourri && ETE_POURRI.moisCalendaires.includes(cal) ? ETE_POURRI.coef : 1;
      const caParSource: Record<string, number> = {};
      let ca = 0,
        matiere = 0,
        emplacement = 0,
        emplacementVariable = 0,
        frais = 0;
      for (const p of pdvs) {
        const j = p.joursPresence[i];
        const v = ((j * caTTCJour(p, i)) / (1 + p.tauxTva)) * coefScen * pourri * g;
        caParSource[p.id] = v;
        ca += v;
        matiere += v * projet.tauxMatiere;
        const pct = (p.emplacement.pctCA ?? 0) * v;
        emplacementVariable += pct;
        emplacement += (p.emplacement.fixeMensuel ?? 0) * infl + (p.emplacement.parJour ?? 0) * j * infl + pct;
        frais += (p.fraisParJour ?? 0) * j * infl;
      }
      let chargesActions = 0;
      if (actions.length) {
        let caCoach = 0;
        for (const a of actions) {
          const v = a.caCalendaire[cal] * coefScen * g;
          caCoach += v;
          matiere += v * a.tauxMatiere;
          chargesActions += a.chargesCalendaire[cal] * infl;
        }
        caParSource.coach = caCoach;
        ca += caCoach;
      }
      const fixes = somme(projet.chargesFixes.map((c) => c.mensuel[i])) * infl;
      const chargesExternes = emplacement + frais + fixes + chargesActions + chMatMensuel * infl;
      const personnel = projet.personnel.etp[i] * projet.personnel.coutMensuelEtp * infl;
      const dirigeant = projet.personnel.remunerationDirigeant * infl;
      const amortissements = somme(invs.map((x) => (m < x.dureeAmortAns * 12 ? x.montant / (x.dureeAmortAns * 12) : 0)));
      const interets = somme(prets.map((p) => p.echeancier[m].interet));
      const remboursementCapital = somme(prets.map((p) => p.echeancier[m].capital));
      const isPaye = y > 0 && i === 3 ? isAnnuel[y - 1] : 0;
      const fe = m === 0 ? fraisEtab : 0;
      // Les frais d'établissement sont déjà sortis de la trésorerie dans le plan de financement initial.
      const flux = ca - matiere - chargesExternes - personnel - dirigeant - interets - remboursementCapital - isPaye;
      tresorerie += flux;
      const ligne: LigneMois = {
        index: m,
        annee: (y + 1) as 1 | 2 | 3,
        calendaire: cal,
        libelle: MOIS_COURTS[cal],
        caParSource,
        ca,
        matiere,
        emplacement,
        emplacementVariable,
        chargesExternes,
        personnel,
        dirigeant,
        fraisEtablissement: fe,
        amortissements,
        interets,
        remboursementCapital,
        isPaye,
        flux,
        tresorerieFin: tresorerie,
      };
      mois.push(ligne);
      lignesAnnee.push(ligne);
    }
    const s = (k: keyof LigneMois) => somme(lignesAnnee.map((l) => l[k] as number));
    const ca = s('ca'),
      matiere = s('matiere'),
      chargesExternes = s('chargesExternes'),
      personnel = s('personnel') + s('dirigeant'),
      fraisEtablissement = s('fraisEtablissement'),
      amortissements = s('amortissements'),
      interets = s('interets');
    const margeBrute = ca - matiere;
    const ebe = margeBrute - chargesExternes - personnel - fraisEtablissement;
    const resultatExploitation = ebe - amortissements;
    const resultatAvantImpot = resultatExploitation - interets;
    let base = resultatAvantImpot;
    if (base < 0) {
      deficitReportable += -base;
      base = 0;
    } else {
      const imput = Math.min(base, deficitReportable);
      deficitReportable -= imput;
      base -= imput;
    }
    const impot = impotSocietes(base);
    isAnnuel[y] = impot;
    const resultatNet = resultatAvantImpot - impot;
    annees.push({
      annee: (y + 1) as 1 | 2 | 3,
      ca,
      matiere,
      margeBrute,
      chargesExternes,
      personnel,
      fraisEtablissement,
      ebe,
      amortissements,
      resultatExploitation,
      interets,
      resultatAvantImpot,
      impot,
      resultatNet,
      caf: resultatNet + amortissements,
      annuitesEmprunts: interets + s('remboursementCapital'),
    });
  }

  // Bilans de fin d'année
  const nature = somme(invs.filter((x) => x.enNature).map((x) => x.montant));
  const depots = somme(projet.autresBesoins.filter((b) => b.nature === 'depot-garantie').map((b) => b.montant));
  const stock = somme(projet.autresBesoins.filter((b) => b.nature === 'stock-initial').map((b) => b.montant));
  const bilans: Bilan[] = annees.map((a, y) => {
    const fin = (y + 1) * 12 - 1;
    const amortCumul = somme(mois.slice(0, fin + 1).map((l) => l.amortissements));
    const immobilisationsNettes = somme(invs.map((x) => x.montant)) - amortCumul;
    const tresorerieFin = mois[fin].tresorerieFin;
    const resultatsCumules = somme(annees.slice(0, y + 1).map((x) => x.resultatNet));
    const capitauxPropres = projet.financement.apport + nature + projet.financement.subventions + resultatsCumules;
    const dettesFinancieres = somme(prets.map((p) => p.echeancier[fin].restantDu));
    const isPayes = somme(mois.slice(0, fin + 1).map((l) => l.isPaye));
    const detteFiscale = somme(isAnnuel.slice(0, y + 1)) - isPayes;
    const totalActif = immobilisationsNettes + depots + stock + tresorerieFin;
    return {
      annee: a.annee,
      immobilisationsNettes,
      depotsGarantie: depots,
      stock,
      tresorerie: tresorerieFin,
      totalActif,
      capitauxPropres,
      dettesFinancieres,
      detteFiscale,
      totalPassif: capitauxPropres + dettesFinancieres + detteFiscale,
    };
  });

  // Seuil de rentabilité (année 1)
  const a1 = annees[0];
  const variables = a1.matiere + somme(mois.slice(0, 12).map((l) => l.emplacementVariable));
  const tauxMCV = a1.ca > 0 ? (a1.ca - variables) / a1.ca : 0;
  const fixesTotales = a1.ca - variables - a1.resultatAvantImpot;
  const caSeuil = tauxMCV > 0 ? fixesTotales / tauxMCV : Infinity;
  let cumul = 0;
  let moisAtteint: string | null = null;
  for (const l of mois.slice(0, 12)) {
    cumul += l.ca;
    if (cumul >= caSeuil) {
      moisAtteint = l.libelle;
      break;
    }
  }

  return { mois, annees, bilans, plan, prets, seuil: { caSeuil, tauxMargeSurCoutsVariables: tauxMCV, moisAtteint }, investissements: invs, chargesMateriel: chMat };
}
