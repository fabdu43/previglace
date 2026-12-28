/**
 * Types du moteur de calcul PréviGlace.
 *
 * Convention : tous les tableaux mensuels d'un projet ont 12 valeurs, indexées
 * par mois d'EXERCICE (index 0 = premier mois de l'exercice, voir `moisDebut`).
 * Les données de référence, elles, sont en mois CALENDAIRES (index 0 = janvier)
 * et sont converties avec `versExercice`.
 *
 * Tous les montants sont en euros HT sauf mention « TTC ».
 */

export type Mensuel = number[]; // 12 valeurs

export type Scenario = 'prudent' | 'realiste' | 'optimiste';

export type TypePointDeVente =
  | 'boutique'
  | 'ambulant'
  | 'marche'
  | 'stand' // grande surface, galerie, événement
  | 'prestation'
  | 'pro';

/** Comment se calcule le chiffre d'affaires d'un point de vente. */
export type ModeCalculCA =
  /** clients par jour × panier moyen TTC × jours de présence */
  | { kind: 'frequentation'; clientsParJour: Mensuel; panierMoyenTTC: number }
  /** CA TTC moyen par jour de présence × jours de présence */
  | { kind: 'parJour'; caParJourTTC: number };

/** Coût de l'emplacement : fixe mensuel, par jour de présence, % du CA (combinables). */
export interface CoutEmplacement {
  fixeMensuel?: number;
  parJour?: number;
  pctCA?: number; // 0.06 = 6 % du CA HT
}

export interface PointDeVente {
  id: string;
  type: TypePointDeVente;
  nom: string;
  actif: boolean;
  joursPresence: Mensuel;
  ca: ModeCalculCA;
  emplacement: CoutEmplacement;
  /** Frais par jour de présence : carburant, déplacement, installation. */
  fraisParJour?: number;
  /** Taux de TVA moyen sur les ventes (5,5 % à emporter, 10 % sur place). */
  tauxTva: number;
}

export type TypeEquipement =
  | 'machine-italienne'
  | 'turbine'
  | 'pasteurisateur'
  | 'vitrine'
  | 'conservateur'
  | 'cellule'
  | 'vehicule'
  | 'autre';

export interface InfoEquipement {
  type: TypeEquipement;
  etat: 'neuf' | 'occasion';
  /** Âge en années si occasion. */
  ageAns?: number;
  revisionFaite?: boolean;
  /** Production en portions par heure (machine italienne) ou litres/heure (turbine). */
  capaciteParHeure?: number;
  sav: 'identifie' | 'inconnu';
  /** Distance du SAV / frigoriste en km. */
  distanceSavKm?: number;
  /** Coût annuel du contrat d'entretien HT, s'il existe. */
  contratEntretienAnnuel?: number;
}

export interface Investissement {
  id: string;
  libelle: string;
  montant: number;
  dureeAmortAns: number;
  /** Apport en nature (pas de sortie de trésorerie). */
  enNature?: boolean;
  equipement?: InfoEquipement;
  /** Ajouté automatiquement par une action du coach. */
  origine?: 'coach';
}

export interface AutreBesoin {
  libelle: string;
  montant: number;
  nature: 'frais-etablissement' | 'depot-garantie' | 'stock-initial' | 'tresorerie-demarrage';
}

export interface Pret {
  libelle: string;
  /** Montant fixe, ou `null` pour « calculé automatiquement » (prêt bancaire qui boucle le plan). */
  montant: number | null;
  tauxAnnuel: number; // 0.041 = 4,1 %
  dureeMois: number;
  differeMois?: number; // différé d'amortissement du capital (intérêts payés)
}

export interface Financement {
  apport: number; // apport en numéraire
  subventions: number;
  prets: Pret[];
}

export interface ChargeFixe {
  libelle: string;
  mensuel: Mensuel;
}

export interface Personnel {
  /** Coût mensuel complet d'un ETP (salaire + charges patronales). */
  coutMensuelEtp: number;
  etp: Mensuel;
  /** Rémunération du dirigeant, charges sociales comprises, par mois. */
  remunerationDirigeant: number;
}

/** Statut juridique envisagé (mêmes valeurs que la question « statut » de l'entretien). */
export type StatutJuridique = 'micro' | 'ei' | 'sarl' | 'sas' | 'nsp';

export interface Fiscal {
  statut: StatutJuridique;
  /** Entreprise individuelle ayant opté pour l'impôt sur les sociétés. */
  optionIS?: boolean;
  /** Régime de TVA. Par défaut : franchise en micro-entreprise, assujetti sinon. */
  tva?: 'assujetti' | 'franchise';
}

export interface Projet {
  /** Statut, impôt et TVA. Absent = « je ne sais pas encore » (société à l'IS, assujettie à la TVA). */
  fiscal?: Fiscal;
  nom: string;
  porteur: string;
  ville: string;
  /** Mois calendaire de début d'exercice (1 = janvier … 12 = décembre). */
  moisDebut: number;
  scenario: Scenario;
  /** Test de résistance : juin, juillet, août à −30 %. */
  etePourri: boolean;
  pointsDeVente: PointDeVente[];
  /** Coût matière + emballages en % du CA HT glace. */
  tauxMatiere: number;
  investissements: Investissement[];
  autresBesoins: AutreBesoin[];
  financement: Financement;
  chargesFixes: ChargeFixe[];
  personnel: Personnel;
  /** Croissance du CA en année 2 et 3 (0.08 = +8 %). */
  croissance: [number, number];
  /** Hausse annuelle des charges. */
  inflationCharges: number;
  /** Identifiants des actions du coach ajoutées au prévisionnel. */
  actionsCoach: string[];
  /** Textes du business plan, par section (rédigés par le client ou proposés par l'IA). */
  textes?: Record<string, string>;
  /** Avancement de l'entretien guidé : réponses données et questions déjà traitées (voir src/lib/entretien.ts). */
  entretien?: { reponses: Record<string, unknown>; faites: string[]; empreinte?: string; courante?: string };
  /** Interview menée par l'IA (voir src/lib/interview) : conversation, mémoire, chiffres précisés. */
  interview?: InterviewProjet;
}

export interface InterviewProjet {
  /** Conversation affichée (c = coach, u = utilisateur). */
  messages: { r: 'c' | 'u'; t: string }[];
  /** Mémoire du coach, par bloc : ce qu'il a appris et ce qui reste à creuser. */
  notes: Record<string, string>;
  /** Avancement des blocs de l'interview. */
  blocs: Record<string, 'en-cours' | 'fait'>;
  /** Chiffres précisés pendant l'interview, réappliqués après chaque recalcul de l'entretien. */
  complements: Record<string, unknown>;
  /** Questions suivies par le coach : posées, répondues, ou à reposer plus tard. */
  questions: { id: string; texte: string; bloc: string; statut: 'posee' | 'repondue' | 'plus-tard' }[];
}

export interface ActionCoach {
  id: string;
  nom: string;
  pourquoi: string;
  investissement: number;
  libelleInvestissement: string;
  tauxMatiere: number;
  /** CA HT additionnel par mois CALENDAIRE (janvier = index 0). */
  caCalendaire: Mensuel;
  /** Charges additionnelles HT par mois CALENDAIRE. */
  chargesCalendaire: Mensuel;
  prerequis: string;
}

export type Gravite = 'ok' | 'attention' | 'bloquant';

export interface Alerte {
  code: string;
  gravite: Gravite;
  titre: string;
  /** Pour le client : tutoiement, conseil. */
  detail: string;
  /** Pour le dossier du banquier : ton professionnel, sans tutoiement ni consigne. */
  banquier: string;
}
