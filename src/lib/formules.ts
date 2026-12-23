/**
 * Les trois formules payantes (décision de Fabien, 23/12/2026).
 * Le forfait déjà payé est déduit quand un client monte en gamme.
 */

export type Formule = 'dossier' | 'coaching' | 'accompagnement';

export interface DefFormule {
  id: Formule;
  nom: string;
  prixCentimes: number;
  accroche: string;
  inclus: string[];
  /** La formule comprend du temps en visio : places limitées par mois. */
  visio: boolean;
}

const INCLUS_DOSSIER = [
  'Ton prévisionnel sur 3 ans, calculé avec les chiffres du métier',
  'Le regard du banquier et le contrôle de ton matériel, avec les solutions',
  'Le coach IA pour tes mois difficiles et tes questions',
  'Ton business plan et ton dossier banque prêts à imprimer',
  'Accès pendant 12 mois',
];

export const FORMULES: Record<Formule, DefFormule> = {
  dossier: {
    id: 'dossier',
    nom: 'Dossier',
    prixCentimes: 14_900,
    accroche: 'Tu construis ton dossier seul, guidé par le coach IA.',
    inclus: INCLUS_DOSSIER,
    visio: false,
  },
  coaching: {
    id: 'coaching',
    nom: 'Dossier + coaching',
    prixCentimes: 39_000,
    accroche: 'Tout le dossier, plus une heure en visio avec un expert glacier.',
    inclus: [...INCLUS_DOSSIER.slice(0, 4), '1 heure d’entretien en visio avec un expert glacier', 'Accès pendant 12 mois'],
    visio: true,
  },
  accompagnement: {
    id: 'accompagnement',
    nom: 'Accompagnement',
    prixCentimes: 99_000,
    accroche: 'On construit ton projet ensemble, jusqu’au rendez-vous banque.',
    // Contenu validé le 23/12/2026.
    inclus: [
      ...INCLUS_DOSSIER.slice(0, 4),
      '3 rendez-vous de coaching (visio ou téléphone) : cadrage du projet, relecture du dossier, préparation du rendez-vous banque',
      'Relecture complète de ton dossier par un expert glacier',
      'Accès direct à ton coach par téléphone ou e-mail pendant 3 mois',
      'Accès pendant 12 mois',
    ],
    visio: true,
  },
};

export const ORDRE: Formule[] = ['dossier', 'coaching', 'accompagnement'];
const rang = (f: Formule) => ORDRE.indexOf(f);

export function estFormule(v: unknown): v is Formule {
  return typeof v === 'string' && v in FORMULES;
}

export interface DejaPaye {
  formule: Formule;
  montantCentimes: number | null;
}

/**
 * Montant à payer pour une formule, en déduisant ce qui a déjà été payé si le client monte en gamme.
 * Retourne null si la formule demandée n'est pas au-dessus de celle déjà active.
 */
export function montantAPayer(cible: Formule, deja: DejaPaye | null): { montantCentimes: number; deductionCentimes: number } | null {
  const prix = FORMULES[cible].prixCentimes;
  if (!deja) return { montantCentimes: prix, deductionCentimes: 0 };
  if (rang(cible) <= rang(deja.formule)) return null;
  const deduction = Math.min(deja.montantCentimes ?? FORMULES[deja.formule].prixCentimes, prix);
  return { montantCentimes: prix - deduction, deductionCentimes: deduction };
}

/** Échéance mensuelle en 3 fois, arrondie vers le bas : le client ne paie jamais plus que le prix affiché. */
export function mensualite3Fois(totalCentimes: number): number {
  return Math.floor(totalCentimes / 3);
}

/** Paiement en 3 fois : activé par défaut, coupé par PAIEMENT_3X=non. */
export function paiement3FoisActif(env: Record<string, string | undefined> = process.env): boolean {
  return !['non', 'off', 'false', '0'].includes((env.PAIEMENT_3X ?? '').trim().toLowerCase());
}

/** Places par mois pour les formules avec visio (réglables). */
export function placesParMois(f: Formule, env: Record<string, string | undefined> = process.env): number | null {
  if (!FORMULES[f].visio) return null;
  const v = parseInt((f === 'coaching' ? env.PLACES_COACHING_PAR_MOIS : env.PLACES_ACCOMPAGNEMENT_PAR_MOIS) ?? '', 10);
  return Number.isFinite(v) && v >= 0 ? v : f === 'coaching' ? 8 : 4;
}

export const euros = (centimes: number) =>
  (centimes / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: centimes % 100 ? 2 : 0, maximumFractionDigits: 2 });
