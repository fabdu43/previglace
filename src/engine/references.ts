/**
 * Base de connaissances métier.
 *
 * ⚠️ Les valeurs ci-dessous sont des valeurs d'EXEMPLE reprises de la maquette.
 * Elles doivent être remplacées par les références de Fabien (puis éditées depuis
 * l'espace administrateur). Chaque bloc porte une source et une date.
 */
import type { ActionCoach, Mensuel, TypeEquipement } from './types';

export const SOURCE_EXEMPLE = 'Valeur d’exemple (maquette, déc. 2026) : à remplacer par les références de Fabien';

/** Multiplicateur de CA par scénario. */
export const COEF_SCENARIO = { prudent: 0.85, realiste: 1, optimiste: 1.1 } as const;

/** Test « été pourri » : baisse du CA en juin, juillet, août (mois calendaires 5, 6, 7). */
export const ETE_POURRI = { moisCalendaires: [5, 6, 7], coef: 0.7 };

/** Impôt sur les sociétés (PME) : taux réduit jusqu'au plafond, puis taux normal. */
export const IS = { tauxReduit: 0.15, plafondTauxReduit: 42_500, tauxNormal: 0.25 };

/**
 * Règles fiscales et sociales utilisées par le moteur (à faire valider par un expert-comptable).
 * Sources : service-public.gouv.fr (franchise en base de TVA F21746 et cotisations du micro-entrepreneur F36232,
 * vérifiées le 01/01/2026 ; impôt sur les sociétés F23575, vérifiée le 17/02/2026), plafonds micro 2026-2028
 * de la loi n° 2026-103 du 19/02/2026 de finances pour 2026, taux des cotisations des artisans et commerçants
 * 2026 publiés par Bpifrance Création.
 */
export const FISCAL = {
  /** Plafond de CA du régime micro, vente de marchandises et denrées à consommer sur place (2026-2028). */
  plafondMicroVente: 203_100,
  /** Franchise en base de TVA, activité commerciale : seuil de base et seuil majoré (2026). */
  franchiseTvaBase: 85_000,
  franchiseTvaMajore: 93_500,
  /** Cotisations du micro-entrepreneur, vente de marchandises : 12,3 % du CA + 0,1 % de formation professionnelle. */
  tauxMicroVente: 0.123 + 0.001,
  /**
   * Cotisations d'un travailleur non salarié au réel, en part de son revenu : ESTIMATION (les taux Urssaf 2026
   * additionnés, retraite, CSG-CRDS, maladie, invalidité, allocations familiales, donnent environ 40 à 45 %).
   */
  tauxTnsSurRevenu: 0.42,
  /** TVA payée sur les achats de matière (denrées), les autres charges et les investissements. */
  tvaMatiere: 0.055,
  tvaCharges: 0.2,
  tvaInvestissements: 0.2,
  /** Mois (0 = premier mois) où la TVA avancée sur les investissements est remboursée (demande de remboursement). */
  moisRemboursementTvaInvest: 3,
};

/** Seuils utilisés par les contrôles « regard du banquier ». */
export const SEUILS = {
  apportCible: 0.3,
  apportMini: 0.15,
  endettementMax: 0.7,
  loyerSurCAMax: 0.12,
  masseSalarialeSurCAMax: 0.4,
  margeBruteMin: 0.6,
  couvertureAnnuitesMin: 1.2,
  dureeMaxPretMateriel: 84,
  /** Masse salariale (salariés + dirigeant) au-delà de laquelle le banquier tique. */
  masseSalarialeAttention: 0.35,
  /** Point mort au-delà duquel la marge de sécurité est trop faible (part du CA prévu). */
  pointMortAttention: 0.9,
};

/** Repères partagés par le moteur et le coach (⚠️ provisoires, à remplacer par ceux de PréviGlace). */
export const REPERES = {
  panierBoutiqueMin: 4.5,
  panierBoutiqueMax: 9,
  /** Dépôt de garantie proposé, en mois de loyer (le métier constate 1 à 3 mois). */
  moisDepotGarantie: 2,
};

/** Prix du neuf HT et durée de vie, par type d'équipement. */
export const CATALOGUE: Record<TypeEquipement, { libelle: string; prixNeufMin: number; prixNeufMax: number; capaciteRef?: number }> = {
  'machine-italienne': { libelle: 'Machine à glace italienne', prixNeufMin: 8_000, prixNeufMax: 15_000, capaciteRef: 240 },
  turbine: { libelle: 'Turbine à glace', prixNeufMin: 9_000, prixNeufMax: 25_000 },
  pasteurisateur: { libelle: 'Pasteurisateur', prixNeufMin: 8_000, prixNeufMax: 20_000 },
  vitrine: { libelle: 'Vitrine réfrigérée', prixNeufMin: 6_000, prixNeufMax: 18_000 },
  conservateur: { libelle: 'Conservateur', prixNeufMin: 1_200, prixNeufMax: 4_000 },
  cellule: { libelle: 'Cellule de surgélation', prixNeufMin: 4_000, prixNeufMax: 12_000 },
  vehicule: { libelle: 'Véhicule équipé', prixNeufMin: 8_000, prixNeufMax: 60_000 },
  autre: { libelle: 'Équipement', prixNeufMin: 0, prixNeufMax: 0 },
};

/** Provision de dépannage quand aucun SAV n'est identifié (HT par an). */
export const PROVISION_DEPANNAGE_ANNUELLE = 1_900;

/** Estimation de l'heure de pointe à partir de la fréquentation journalière. */
export const POINTE = {
  /** Part des clients d'une journée servis pendant l'heure la plus chargée. */
  partHeurePointe: 0.26,
  /** Un samedi d'été par rapport à un jour moyen du mois. */
  coefSamedi: 1.4,
  /** Portions (boules ou cornets) par client. */
  portionsParClient: 1.8,
};

/** Activités proposées par le coach pour passer les mois difficiles (mois calendaires, janvier = 0). */
export const ACTIONS_COACH: ActionCoach[] = [
  {
    id: 'gaufres',
    nom: 'Gaufres et crêpes',
    pourquoi: 'Les clients passent encore devant ta vitrine en automne : avec du chaud à vendre, ils entrent.',
    investissement: 2_200,
    libelleInvestissement: 'Gaufrier, crêpière et plancha',
    tauxMatiere: 0.22,
    caCalendaire: [0, 0, 900, 500, 0, 0, 0, 0, 300, 1_600, 1_700, 2_300],
    chargesCalendaire: [0, 0, 40, 20, 0, 0, 0, 0, 10, 60, 60, 80],
    prerequis: 'Formation crêpe conseillée, déclaration de l’activité, hotte selon le local.',
  },
  {
    id: 'boissons',
    nom: 'Chocolat chaud, café et vin chaud',
    pourquoi: 'Le panier moyen monte dès que la température baisse, avec une marge très forte.',
    investissement: 2_600,
    libelleInvestissement: 'Machine à café et chocolatière',
    tauxMatiere: 0.2,
    caCalendaire: [0, 0, 500, 300, 0, 0, 0, 0, 200, 900, 1_100, 1_600],
    chargesCalendaire: [0, 0, 20, 10, 0, 0, 0, 0, 10, 30, 40, 50],
    prerequis: 'Licence adaptée pour le vin chaud.',
  },
  {
    id: 'buches',
    nom: 'Bûches glacées et desserts de fêtes',
    pourquoi: 'Décembre peut devenir ton deuxième meilleur mois : précommandes, entreprises, familles.',
    investissement: 900,
    libelleInvestissement: 'Moules et emballages bûches',
    tauxMatiere: 0.3,
    caCalendaire: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1_200, 6_500],
    chargesCalendaire: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 150, 1_100],
    prerequis: 'Capacité de stockage négatif suffisante en décembre.',
  },
  {
    id: 'hiver',
    nom: 'Ouvrir les week-ends et vacances de janvier-février',
    pourquoi: 'Au lieu de fermer deux mois, tu vends gaufres, crêpes et boissons les jours où il y a du monde.',
    investissement: 0,
    libelleInvestissement: '',
    tauxMatiere: 0.25,
    caCalendaire: [2_600, 3_800, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    chargesCalendaire: [1_500, 1_800, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    prerequis: 'Personnel les week-ends, chauffage du local.',
  },
  {
    id: 'pros',
    nom: 'Vente aux restaurants et épiceries fines',
    pourquoi: 'Un chiffre régulier toute l’année, qui ne dépend pas de la météo.',
    investissement: 1_500,
    libelleInvestissement: 'Bacs et caisses isothermes',
    tauxMatiere: 0.45,
    caCalendaire: [700, 700, 600, 600, 800, 800, 800, 800, 800, 800, 800, 800],
    chargesCalendaire: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
    prerequis: 'Chaîne du froid pour la livraison, agrément sanitaire selon les volumes.',
  },
  {
    id: 'events',
    nom: 'Privatisations et arbres de Noël d’entreprises',
    pourquoi: 'Les comités d’entreprise cherchent des animations originales en fin d’année.',
    investissement: 600,
    libelleInvestissement: 'Matériel d’animation',
    tauxMatiere: 0.3,
    caCalendaire: [0, 0, 0, 0, 0, 0, 0, 0, 0, 400, 900, 2_700],
    chargesCalendaire: [0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 60, 150],
    prerequis: 'Démarchage des CE dès septembre.',
  },
];

export const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export const zeros = (): Mensuel => Array(12).fill(0);
