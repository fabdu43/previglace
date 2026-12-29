/**
 * Moteur de prévisionnel : 36 mois calculés mois par mois, puis agrégés en
 * comptes de résultat, bilans et plan de trésorerie.
 *
 * Simplifications assumées en V1 (à valider avec un expert-comptable) :
 * - statut : micro-entreprise, entreprise individuelle (IR ou option IS) ou société à l'IS (voir regimeFiscal) ;
 * - TVA : franchise (tout TTC) ou assujetti (résultat HT, trésorerie TTC, TVA versée le mois suivant) ;
 * - amortissements linéaires à partir du premier mois ;
 * - frais d'établissement passés en charges le premier mois ;
 * - stock constant (le stock initial reste à l'actif) ;
 * - subventions et apport en nature traités comme des fonds propres ;
 * - IS de l'année N payé au 4e mois de l'année N+1, déficits reportables ;
 * - le test « été pourri » ne touche que l'année 1.
 */
import { ACTIONS_COACH, COEF_SCENARIO, ETE_POURRI, FISCAL, IS, PROVISION_DEPANNAGE_ANNUELLE, MOIS_COURTS } from './references';
import type { ActionCoach, Investissement, Mensuel, PointDeVente, Pret, Projet, StatutJuridique } from './types';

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
  /** Rémunération (société) ou prélèvements personnels (micro, EI) du dirigeant. */
  dirigeant: number;
  /** Cotisations sociales du dirigeant calculées par le moteur (micro, EI à l'IR). */
  cotisationsDirigeant: number;
  fraisEtablissement: number;
  amortissements: number;
  interets: number;
  remboursementCapital: number;
  isPaye: number;
  /** TVA (assujetti) : collectée sur les ventes, payée sur les achats, versée à l'État, remboursée. */
  tvaCollectee: number;
  tvaDeductible: number;
  tvaVersee: number;
  tvaRemboursee: number;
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
  /** Salariés + rémunération du dirigeant (société) + cotisations du dirigeant calculées (micro, EI). */
  personnel: number;
  salaries: number;
  remunerationDirigeant: number;
  cotisationsDirigeant: number;
  fraisEtablissement: number;
  ebe: number;
  amortissements: number;
  resultatExploitation: number;
  interets: number;
  resultatAvantImpot: number;
  impot: number;
  resultatNet: number;
  caf: number;
  /** Prélèvements personnels du dirigeant (micro, EI) : sortis de la trésorerie, hors compte de résultat. */
  prelevements: number;
  /** CAF moins les prélèvements du dirigeant : ce qui reste vraiment pour rembourser. */
  cafDisponible: number;
  annuitesEmprunts: number; // capital + intérêts
}

export interface Bilan {
  annee: 1 | 2 | 3;
  immobilisationsNettes: number;
  depotsGarantie: number;
  stock: number;
  creanceTva: number;
  /** Trésorerie positive (actif). Une trésorerie négative est présentée en découvert au passif. */
  tresorerie: number;
  totalActif: number;
  capitauxPropres: number;
  dettesFinancieres: number;
  detteFiscale: number;
  detteTva: number;
  /** Découvert bancaire : trésorerie négative en fin d'année. */
  decouvert: number;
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
  /** TVA payée sur les investissements, avancée au départ puis remboursée (assujetti). */
  tvaAvancee: number;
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
  fiscal: RegimeFiscal;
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

/** Régime fiscal et social effectif du projet, avec les hypothèses retenues écrites en clair. */
export interface RegimeFiscal {
  statut: StatutJuridique;
  /** micro : micro-entreprise ; ir : entreprise individuelle à l'impôt sur le revenu ; is : impôt sur les sociétés. */
  regime: 'micro' | 'ir' | 'is';
  tva: 'assujetti' | 'franchise';
  /** Le dirigeant est travailleur non salarié (cotisations sur son revenu ou son CA). */
  dirigeantTns: boolean;
  libelle: string;
  hypotheses: string[];
}

export const LIBELLES_STATUT: Record<StatutJuridique, string> = {
  micro: 'Micro-entreprise',
  ei: 'Entreprise individuelle',
  sarl: 'EURL ou SARL',
  sas: 'SASU ou SAS',
  nsp: 'Statut pas encore choisi',
};

export function regimeFiscal(projet: Projet): RegimeFiscal {
  // Anciens projets : le statut n'était enregistré que dans les réponses de l'entretien.
  const ancien = projet.entretien?.reponses?.statut;
  const statut: StatutJuridique = projet.fiscal?.statut ?? (typeof ancien === 'string' && ancien in LIBELLES_STATUT ? (ancien as StatutJuridique) : 'nsp');
  const regime = statut === 'micro' ? 'micro' : statut === 'ei' && !projet.fiscal?.optionIS ? 'ir' : 'is';
  const tva = projet.fiscal?.tva ?? (statut === 'micro' ? 'franchise' : 'assujetti');
  const h: string[] = [];
  if (statut === 'nsp') h.push('Statut pas encore choisi : calcul fait comme une société à l’impôt sur les sociétés (SASU, SARL), assujettie à la TVA.');
  if (regime === 'micro') h.push(`Micro-entreprise : pas d’impôt sur les sociétés ; cotisations sociales de ${(FISCAL.tauxMicroVente * 100).toFixed(1).replace('.', ',')} % du chiffre d’affaires ; les charges réelles sont payées mais ne sont pas déductibles. Ce que le dirigeant prélève pour vivre n’est pas une charge. L’impôt sur le revenu est personnel et n’est pas compté ici.`);
  if (regime === 'ir') h.push(`Entreprise individuelle à l’impôt sur le revenu : pas d’impôt sur les sociétés ; cotisations sociales du dirigeant estimées à ${Math.round(FISCAL.tauxTnsSurRevenu * 100)} % de son revenu professionnel ; ses prélèvements ne sont pas une charge. L’impôt sur le revenu est personnel et n’est pas compté ici.`);
  if (regime === 'is') h.push(statut === 'sas'
    ? 'Société à l’impôt sur les sociétés (15 % jusqu’à 42 500 € de bénéfice, 25 % au-delà). Rémunération du président saisie charges sociales comprises (assimilé salarié). L’option pour l’impôt sur le revenu n’est pas modélisée.'
    : statut === 'sarl'
      ? 'Société à l’impôt sur les sociétés (15 % jusqu’à 42 500 € de bénéfice, 25 % au-delà). Rémunération du gérant saisie charges sociales comprises. L’option pour l’impôt sur le revenu n’est pas modélisée.'
      : 'Impôt sur les sociétés : 15 % jusqu’à 42 500 € de bénéfice, 25 % au-delà. Rémunération du dirigeant saisie charges sociales comprises.');
  h.push(tva === 'franchise'
    ? 'Franchise en base de TVA : pas de TVA facturée, le chiffre d’affaires est le prix payé par le client ; achats, charges et investissements sont comptés TVA comprise car elle n’est pas récupérée.'
    : 'Assujetti à la TVA : compte de résultat hors taxes ; trésorerie TVA comprise, TVA reversée chaque mois (mois suivant) ; TVA payée sur les investissements avancée au départ puis remboursée au 4e mois.');
  return { statut, regime, tva, dirigeantTns: statut !== 'sas', libelle: LIBELLES_STATUT[statut], hypotheses: h };
}

/** Charges fixes sans TVA (assurances, frais bancaires). */
const SANS_TVA = /assurance|banque|bancaire/i;

/** Investissements comptés TVA comprise en franchise (TVA non récupérable). */
function investissementsComptables(invs: Investissement[], tva: RegimeFiscal['tva']): Investissement[] {
  return tva === 'franchise' ? invs.map((x) => ({ ...x, montant: x.montant * (1 + FISCAL.tvaInvestissements) })) : invs;
}

export function planFinancement(projet: Projet, invs = investissementsEffectifs(projet)): { plan: PlanFinancement; prets: Pret[] } {
  const rf = regimeFiscal(projet);
  const invsC = investissementsComptables(invs, rf.tva);
  const tvaInvest = rf.tva === 'assujetti' ? somme(invs.filter((x) => !x.enNature).map((x) => x.montant)) * FISCAL.tvaInvestissements : 0;
  const besoins = projet.autresBesoins.map((b) => ({ ...b, montant: rf.tva === 'franchise' && b.nature === 'stock-initial' ? b.montant * (1 + FISCAL.tvaMatiere) : b.montant }));
  const emplois: LignePlan[] = [
    { libelle: rf.tva === 'franchise' ? 'Programme d’investissements (TVA comprise)' : 'Programme d’investissements (HT)', montant: somme(invsC.map((x) => x.montant)) },
    ...(tvaInvest > 0 ? [{ libelle: 'TVA à avancer sur les investissements (remboursée ensuite)', montant: tvaInvest }] : []),
    ...besoins.map((b) => ({ libelle: b.libelle, montant: b.montant })),
  ];
  const totalBesoins = somme(emplois.map((e) => e.montant));
  const nature = somme(invsC.filter((x) => x.enNature).map((x) => x.montant));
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
    somme(invsC.filter((x) => !x.enNature).map((x) => x.montant)) + tvaInvest +
    somme(besoins.filter((b) => b.nature !== 'tresorerie-demarrage').map((b) => b.montant));
  const tresorerieInitiale = apport + subventions + somme(prets.map((p) => p.montant as number)) - sortiesInitiales;
  return { plan: { emplois, totalBesoins, ressources, totalRessources, pretCalcule, tresorerieInitiale, tvaAvancee: tvaInvest }, prets };
}

function impotSocietes(base: number): number {
  if (base <= 0) return 0;
  return Math.min(base, IS.plafondTauxReduit) * IS.tauxReduit + Math.max(0, base - IS.plafondTauxReduit) * IS.tauxNormal;
}

export function calculer(projet: Projet): ResultatPrevisionnel {
  const rf = regimeFiscal(projet);
  const franchise = rf.tva === 'franchise';
  const invs = investissementsEffectifs(projet);
  const invsC = investissementsComptables(invs, rf.tva);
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
  // En franchise, la TVA payée sur les achats et les charges n'est pas récupérée : elle s'ajoute au coût.
  const kMat = franchise ? 1 + FISCAL.tvaMatiere : 1;
  const kCh = franchise ? 1 + FISCAL.tvaCharges : 1;
  const tauxCharges = (libelle: string) => (SANS_TVA.test(libelle) ? 0 : FISCAL.tvaCharges);
  const dirigeantEnCharge = rf.regime === 'is';

  const mois: LigneMois[] = [];
  const isAnnuel: number[] = [0, 0, 0];
  let tresorerie = plan.tresorerieInitiale;
  let deficitReportable = 0;
  // TVA : solde dû à l'État (positif) ou créance (négatif), reporté de mois en mois.
  let tvaDue = 0;
  let creditInvest = plan.tvaAvancee;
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
        tvaCollectee = 0,
        matiere = 0,
        emplacement = 0,
        emplacementVariable = 0,
        frais = 0;
      for (const p of pdvs) {
        const j = p.joursPresence[i];
        const ttc = j * caTTCJour(p, i) * coefScen * pourri * g;
        // En franchise, le client paie le prix affiché et il n'y a pas de TVA à reverser.
        const v = franchise ? ttc : ttc / (1 + p.tauxTva);
        tvaCollectee += ttc - v;
        caParSource[p.id] = v;
        ca += v;
        matiere += v * projet.tauxMatiere * kMat;
        const pct = (p.emplacement.pctCA ?? 0) * v;
        emplacementVariable += pct;
        emplacement += ((p.emplacement.fixeMensuel ?? 0) * infl + (p.emplacement.parJour ?? 0) * j * infl) * kCh + pct;
        frais += (p.fraisParJour ?? 0) * j * infl * kCh;
      }
      let chargesActions = 0;
      if (actions.length) {
        let caCoach = 0;
        for (const a of actions) {
          const v = a.caCalendaire[cal] * coefScen * g;
          caCoach += v;
          if (!franchise) tvaCollectee += v * FISCAL.tvaMatiere;
          matiere += v * a.tauxMatiere * kMat;
          chargesActions += a.chargesCalendaire[cal] * infl * kCh;
        }
        caParSource.coach = caCoach;
        ca += caCoach;
      }
      const fixes = somme(projet.chargesFixes.map((c) => c.mensuel[i] * (franchise && !SANS_TVA.test(c.libelle) ? kCh : 1))) * infl;
      const chargesExternes = emplacement + frais + fixes + chargesActions + chMatMensuel * infl * kCh;
      // TVA déductible sur ce qui est acheté ce mois (assujetti seulement).
      const tvaDeductible = franchise ? 0
        : matiere * FISCAL.tvaMatiere
          + (emplacement - emplacementVariable + frais + chargesActions + chMatMensuel * infl) * FISCAL.tvaCharges
          + emplacementVariable * FISCAL.tvaCharges
          + somme(projet.chargesFixes.map((c) => c.mensuel[i] * tauxCharges(c.libelle))) * infl;
      const personnel = projet.personnel.etp[i] * projet.personnel.coutMensuelEtp * infl;
      const dirigeant = projet.personnel.remunerationDirigeant * infl;
      // Micro-entreprise : cotisations sur le chiffre d'affaires du mois.
      const cotisationsDirigeant = rf.regime === 'micro' ? ca * FISCAL.tauxMicroVente : 0;
      const amortissements = somme(invsC.map((x) => (m < x.dureeAmortAns * 12 ? x.montant / (x.dureeAmortAns * 12) : 0)));
      const interets = somme(prets.map((p) => p.echeancier[m].interet));
      const remboursementCapital = somme(prets.map((p) => p.echeancier[m].capital));
      const isPaye = y > 0 && i === 3 ? isAnnuel[y - 1] : 0;
      const fe = m === 0 ? fraisEtab : 0;

      // TVA : le solde du mois précédent est versé ce mois-ci ; un crédit se reporte.
      let tvaVersee = 0;
      if (!franchise) {
        if (tvaDue > 0) { tvaVersee = tvaDue; tvaDue = 0; }
        tvaDue += tvaCollectee - tvaDeductible;
      }
      const tvaRemboursee = m === FISCAL.moisRemboursementTvaInvest ? creditInvest : 0;
      if (tvaRemboursee) creditInvest = 0;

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
        cotisationsDirigeant,
        fraisEtablissement: fe,
        amortissements,
        interets,
        remboursementCapital,
        isPaye,
        tvaCollectee,
        tvaDeductible,
        tvaVersee,
        tvaRemboursee,
        flux: 0,
        tresorerieFin: 0,
      };
      mois.push(ligne);
      lignesAnnee.push(ligne);
    }
    const s = (k: keyof LigneMois) => somme(lignesAnnee.map((l) => l[k] as number));
    const ca = s('ca'),
      matiere = s('matiere'),
      chargesExternes = s('chargesExternes'),
      salaries = s('personnel'),
      remunerationDirigeant = s('dirigeant'),
      fraisEtablissement = s('fraisEtablissement'),
      amortissements = s('amortissements'),
      interets = s('interets');
    // Entreprise individuelle à l'IR : cotisations sur le revenu professionnel (bénéfice avant cotisations).
    if (rf.regime === 'ir') {
      const avantCotisations = ca - matiere - chargesExternes - salaries - fraisEtablissement - amortissements - interets;
      const t = FISCAL.tauxTnsSurRevenu;
      const cot = avantCotisations > 0 ? (avantCotisations * t) / (1 + t) : 0;
      for (const l of lignesAnnee) l.cotisationsDirigeant = cot / 12;
    }
    const cotisationsDirigeant = s('cotisationsDirigeant');
    const personnel = salaries + (dirigeantEnCharge ? remunerationDirigeant : 0) + cotisationsDirigeant;
    const margeBrute = ca - matiere;
    const ebe = margeBrute - chargesExternes - personnel - fraisEtablissement;
    const resultatExploitation = ebe - amortissements;
    const resultatAvantImpot = resultatExploitation - interets;
    let impot = 0;
    if (rf.regime === 'is') {
      let base = resultatAvantImpot;
      if (base < 0) {
        deficitReportable += -base;
        base = 0;
      } else {
        const imput = Math.min(base, deficitReportable);
        deficitReportable -= imput;
        base -= imput;
      }
      impot = impotSocietes(base);
    }
    isAnnuel[y] = impot;
    const resultatNet = resultatAvantImpot - impot;
    // Trésorerie du mois, une fois les cotisations connues.
    for (const l of lignesAnnee) {
      l.flux = l.ca - l.matiere - l.chargesExternes - l.personnel - l.dirigeant - l.cotisationsDirigeant - l.interets - l.remboursementCapital - l.isPaye
        + l.tvaCollectee - l.tvaDeductible - l.tvaVersee + l.tvaRemboursee;
      tresorerie += l.flux;
      l.tresorerieFin = tresorerie;
    }
    const prelevements = dirigeantEnCharge ? 0 : remunerationDirigeant;
    const caf = resultatNet + amortissements;
    annees.push({
      annee: (y + 1) as 1 | 2 | 3,
      ca,
      matiere,
      margeBrute,
      chargesExternes,
      personnel,
      salaries,
      remunerationDirigeant: dirigeantEnCharge ? remunerationDirigeant : 0,
      cotisationsDirigeant,
      fraisEtablissement,
      ebe,
      amortissements,
      resultatExploitation,
      interets,
      resultatAvantImpot,
      impot,
      resultatNet,
      caf,
      prelevements,
      cafDisponible: caf - prelevements,
      annuitesEmprunts: interets + s('remboursementCapital'),
    });
  }

  // Bilans de fin d'année
  const nature = somme(invsC.filter((x) => x.enNature).map((x) => x.montant));
  const depots = somme(projet.autresBesoins.filter((b) => b.nature === 'depot-garantie').map((b) => b.montant));
  const stock = somme(projet.autresBesoins.filter((b) => b.nature === 'stock-initial').map((b) => b.montant * (franchise ? 1 + FISCAL.tvaMatiere : 1)));
  const bilans: Bilan[] = annees.map((a, y) => {
    const fin = (y + 1) * 12 - 1;
    const jusque = mois.slice(0, fin + 1);
    const amortCumul = somme(jusque.map((l) => l.amortissements));
    const immobilisationsNettes = somme(invsC.map((x) => x.montant)) - amortCumul;
    const tresorerieFin = mois[fin].tresorerieFin;
    const resultatsCumules = somme(annees.slice(0, y + 1).map((x) => x.resultatNet));
    const prelevementsCumules = somme(annees.slice(0, y + 1).map((x) => x.prelevements));
    const capitauxPropres = projet.financement.apport + nature + projet.financement.subventions + resultatsCumules - prelevementsCumules;
    const dettesFinancieres = somme(prets.map((p) => p.echeancier[fin].restantDu));
    const isPayes = somme(jusque.map((l) => l.isPaye));
    const detteFiscale = somme(isAnnuel.slice(0, y + 1)) - isPayes;
    // Solde de TVA : ce qui est dû à l'État (passif) ou à récupérer (actif).
    const soldeTva = franchise ? 0
      : somme(jusque.map((l) => l.tvaCollectee - l.tvaDeductible - l.tvaVersee + l.tvaRemboursee)) - plan.tvaAvancee;
    const creanceTva = Math.max(0, -soldeTva);
    const detteTva = Math.max(0, soldeTva);
    const tresorerieActif = Math.max(0, tresorerieFin);
    const decouvert = Math.max(0, -tresorerieFin);
    const totalActif = immobilisationsNettes + depots + stock + creanceTva + tresorerieActif;
    return {
      annee: a.annee,
      immobilisationsNettes,
      depotsGarantie: depots,
      stock,
      creanceTva,
      tresorerie: tresorerieActif,
      totalActif,
      capitauxPropres,
      dettesFinancieres,
      detteFiscale,
      detteTva,
      decouvert,
      totalPassif: capitauxPropres + dettesFinancieres + detteFiscale + detteTva + decouvert,
    };
  });

  // Seuil de rentabilité (année 1) : les cotisations de la micro-entreprise sont proportionnelles au CA.
  const a1 = annees[0];
  const variables = a1.matiere + somme(mois.slice(0, 12).map((l) => l.emplacementVariable)) + (rf.regime === 'micro' ? a1.cotisationsDirigeant : 0);
  const tauxMCV = a1.ca > 0 ? (a1.ca - variables) / a1.ca : 0;
  // Ce qu'il faut couvrir : toutes les charges fixes, et en micro ou EI ce que le dirigeant prélève pour vivre.
  const fixesTotales = a1.ca - variables - a1.resultatAvantImpot + a1.prelevements;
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

  return { mois, annees, bilans, plan, prets, seuil: { caSeuil, tauxMargeSurCoutsVariables: tauxMCV, moisAtteint }, investissements: invs, chargesMateriel: chMat, fiscal: rf };
}
