/**
 * Matériel selon ce que le glacier va fabriquer (décision de Fabien, 24/12/2026) :
 * on propose le matériel qui va avec l'activité, le client coche, et pour chaque matériel
 * on demande le nombre, neuf ou occasion, le prix et si le SAV est connu.
 *
 * ⚠️ Prix proposés par défaut : repères provisoires, à remplacer par les références métier.
 */
import type { Investissement, TypeEquipement } from '@/engine';

/** Ce que le glacier veut vendre (choix multiple) : chaque produit apporte son matériel. */
export type Produit = 'italienne' | 'bac' | 'achetee' | 'granites' | 'sundaes' | 'milkshakes' | 'desserts' | 'batonnets' | 'gaufres';
export type CleMateriel =
  | 'machine-italienne' | 'pasteurisateur' | 'turbine' | 'vitrine' | 'cellule' | 'conservateur'
  | 'granite' | 'batonnets' | 'nappages' | 'mixeur' | 'gaufrier' | 'mobilier' | 'vehicule';

export interface LigneMateriel {
  cle: CleMateriel;
  nombre: number;
  etat: 'neuf' | 'occasion';
  /** Prix HT d'un exemplaire. */
  prixUnitaire: number;
  /** Le client sait qui le répare (SAV ou frigoriste proche) ; null = pas encore précisé (compté comme sans SAV). */
  sav: boolean | null;
  /** Occasion : révision faite ou prévue avant l'achat, avec facture. */
  revision?: boolean;
}

export const PRODUITS: { v: Produit; l: string }[] = [
  { v: 'italienne', l: 'Glace à l’italienne' },
  { v: 'bac', l: 'Glace artisanale en bac et sorbets' },
  { v: 'achetee', l: 'Glace achetée toute faite (bacs, pots, bâtonnets)' },
  { v: 'granites', l: 'Granités' },
  { v: 'sundaes', l: 'Sundaes et coupes glacées' },
  { v: 'milkshakes', l: 'Milk-shakes et frappés' },
  { v: 'desserts', l: 'Desserts glacés (bûches, vacherins, entremets)' },
  { v: 'batonnets', l: 'Bâtonnets et esquimaux maison' },
  { v: 'gaufres', l: 'Gaufres et crêpes' },
];

export function estProduit(v: unknown): v is Produit {
  return typeof v === 'string' && PRODUITS.some((p) => p.v === v);
}

interface DefMateriel {
  libelle: string;
  /** Type pour les contrôles du moteur ; absent = pas de contrôle SAV (mobilier, véhicule). */
  type?: TypeEquipement;
  prixDefaut: number;
  nombreDefaut: number;
  amortAns: number;
}

export const MATERIELS: Record<CleMateriel, DefMateriel> = {
  'machine-italienne': { libelle: 'Machine à glace italienne', type: 'machine-italienne', prixDefaut: 11_000, nombreDefaut: 1, amortAns: 5 },
  pasteurisateur: { libelle: 'Pasteurisateur', type: 'pasteurisateur', prixDefaut: 12_000, nombreDefaut: 1, amortAns: 5 },
  turbine: { libelle: 'Turbine à glace', type: 'turbine', prixDefaut: 14_000, nombreDefaut: 1, amortAns: 5 },
  vitrine: { libelle: 'Vitrine à glace', type: 'vitrine', prixDefaut: 9_000, nombreDefaut: 1, amortAns: 5 },
  cellule: { libelle: 'Cellule de surgélation', type: 'cellule', prixDefaut: 6_000, nombreDefaut: 1, amortAns: 5 },
  conservateur: { libelle: 'Conservateur', type: 'conservateur', prixDefaut: 1_500, nombreDefaut: 2, amortAns: 5 },
  granite: { libelle: 'Machine à granité', type: 'autre', prixDefaut: 2_500, nombreDefaut: 1, amortAns: 5 },
  batonnets: { libelle: 'Machine ou moules à bâtonnets', type: 'autre', prixDefaut: 3_000, nombreDefaut: 1, amortAns: 5 },
  nappages: { libelle: 'Bar à nappages et toppings', prixDefaut: 1_200, nombreDefaut: 1, amortAns: 5 },
  mixeur: { libelle: 'Mixeur à milk-shakes', prixDefaut: 800, nombreDefaut: 1, amortAns: 3 },
  gaufrier: { libelle: 'Gaufrier et crêpière', prixDefaut: 1_200, nombreDefaut: 1, amortAns: 5 },
  mobilier: { libelle: 'Mobilier, comptoir et petit matériel', prixDefaut: 4_000, nombreDefaut: 1, amortAns: 5 },
  vehicule: { libelle: 'Triporteur ou véhicule équipé', type: 'vehicule', prixDefaut: 9_500, nombreDefaut: 1, amortAns: 5 },
};

export const ORDRE_MATERIEL: CleMateriel[] = ['machine-italienne', 'pasteurisateur', 'turbine', 'vitrine', 'cellule', 'conservateur', 'granite', 'batonnets', 'nappages', 'mixeur', 'gaufrier', 'mobilier', 'vehicule'];

const PAR_PRODUIT: Record<Produit, CleMateriel[]> = {
  italienne: ['machine-italienne'],
  bac: ['pasteurisateur', 'turbine', 'vitrine', 'cellule', 'conservateur'],
  achetee: ['vitrine', 'conservateur'],
  granites: ['granite'],
  sundaes: ['nappages'],
  milkshakes: ['mixeur'],
  desserts: ['cellule', 'conservateur'],
  batonnets: ['batonnets', 'conservateur'],
  gaufres: ['gaufrier'],
};

/** Machines de production : celles qui passent en occasion dans le cas « un peu des deux ». */
const PRODUCTION: CleMateriel[] = ['machine-italienne', 'pasteurisateur', 'turbine', 'granite', 'batonnets'];

/** Matériel proposé (coché d'office) pour les produits choisis, sans doublon, plus le mobilier. */
export function materielPropose(produits: Produit[], ambulant: boolean): LigneMateriel[] {
  const voulues = new Set<CleMateriel>([...produits.flatMap((p) => PAR_PRODUIT[p] ?? []), 'mobilier', ...(ambulant ? (['vehicule'] as const) : [])]);
  const cles = ORDRE_MATERIEL.filter((c) => voulues.has(c));
  return cles.map((cle) => ({ cle, nombre: MATERIELS[cle].nombreDefaut, etat: 'neuf', prixUnitaire: MATERIELS[cle].prixDefaut, sav: null }));
}

export const totalMateriel = (l: LigneMateriel[]) => l.reduce((s, x) => s + x.nombre * x.prixUnitaire, 0);

/** Diagnostic gratuit : le matériel proposé, ajusté au budget total, à l'état et au SAV déclarés. */
export function materielDepuisBudget(produits: Produit[], ambulant: boolean, budget: number, etat: 'neuf' | 'occasion' | 'mixte', sav: boolean | null): LigneMateriel[] {
  const l = materielPropose(produits, ambulant);
  const k = budget / Math.max(1, totalMateriel(l));
  return l.map((x) => ({
    ...x,
    prixUnitaire: Math.round((x.prixUnitaire * k) / 50) * 50,
    etat: etat === 'mixte' ? (PRODUCTION.includes(x.cle) ? 'occasion' : 'neuf') : etat,
    sav,
  }));
}

/** Transforme le matériel en investissements : un par exemplaire, pour que chaque machine soit contrôlée. */
export function investissementsMateriel(lignes: LigneMateriel[]): Investissement[] {
  const inv: Investissement[] = [];
  for (const x of lignes) {
    const def = MATERIELS[x.cle];
    for (let i = 1; i <= x.nombre; i++) {
      inv.push({
        id: x.nombre > 1 ? `${x.cle}-${i}` : x.cle,
        libelle: x.nombre > 1 ? `${def.libelle} n°${i}` : def.libelle,
        montant: x.prixUnitaire,
        dureeAmortAns: def.amortAns,
        ...(def.type && def.type !== 'vehicule'
          ? { equipement: {
              type: def.type,
              etat: x.etat,
              revisionFaite: x.etat === 'neuf' ? undefined : x.revision === true,
              ...(def.type === 'machine-italienne' ? { capaciteParHeure: x.etat === 'neuf' ? 240 : 120 } : {}),
              sav: x.sav === true ? 'identifie' : 'inconnu',
            } }
          : {}),
      });
    }
  }
  return inv;
}

export function estCleMateriel(v: unknown): v is CleMateriel {
  return typeof v === 'string' && v in MATERIELS;
}

/** Vérifie une liste de matériel saisie (côté client ou renvoyée par l'IA). */
export function normaliserMateriel(v: unknown): LigneMateriel[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const vues = new Set<string>();
  const l: LigneMateriel[] = [];
  for (const x of v) {
    if (!x || typeof x !== 'object') return undefined;
    const o = x as Record<string, unknown>;
    const nombre = Number(o.nombre);
    const prix = Number(o.prixUnitaire);
    if (!estCleMateriel(o.cle) || vues.has(o.cle)) return undefined;
    if (!Number.isInteger(nombre) || nombre < 1 || nombre > 10) return undefined;
    if (!Number.isFinite(prix) || prix < 0 || prix > 150_000) return undefined;
    if (o.etat !== 'neuf' && o.etat !== 'occasion') return undefined;
    vues.add(o.cle);
    l.push({ cle: o.cle, nombre, etat: o.etat, prixUnitaire: Math.round(prix), sav: o.sav === true ? true : o.sav === false ? false : null, ...(o.etat === 'occasion' && o.revision === true ? { revision: true } : {}) });
  }
  return l;
}

/** Machines dont le SAV doit être renseigné (pas le mobilier ni le véhicule). */
export function savARenseigner(l: LigneMateriel[]): LigneMateriel[] {
  return l.filter((x) => { const t = MATERIELS[x.cle].type; return !!t && t !== 'vehicule' && x.sav === null; });
}

export function libelleMateriel(l: LigneMateriel[]): string {
  if (!l.length) return 'Aucun matériel';
  return l.map((x) => `${x.nombre > 1 ? `${x.nombre} × ` : ''}${MATERIELS[x.cle].libelle} (${x.etat}, ${x.prixUnitaire.toLocaleString('fr-FR')} €)`).join(' ; ');
}
