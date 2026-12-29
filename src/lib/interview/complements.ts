import { versExercice, type AutreBesoin, type Mensuel, type Pret, type Projet } from '@/engine';

/**
 * Chiffres précisés pendant l'interview IA, au-delà des réponses de l'entretien.
 * Ils sont gardés à part (projet.interview.complements) et réappliqués sur le projet
 * chaque fois qu'il est reconstruit à partir des réponses : rien n'est perdu.
 * Toutes les valeurs sont vérifiées ici ; l'IA ne peut rien écrire d'autre.
 */

const MODES = ['boutique', 'marches', 'stands', 'ambulant'] as const;
type Mode = (typeof MODES)[number];
const NATURES = ['frais-etablissement', 'depot-garantie', 'stock-initial', 'tresorerie-demarrage'] as const;

export interface Complements {
  /** Clients par jour moyen à la boutique, mois par mois (janvier = 0), 0 si fermé. */
  clientsParMoisBoutique?: Mensuel;
  joursParSemaineBoutique?: number;
  /** Jours d'ouverture par mois quand le porteur les donne ainsi (« 25 jours par mois ») : prioritaire sur les jours par semaine. */
  joursParMoisBoutique?: number;
  /** TVA moyenne de la boutique (0,055 à emporter, 0,10 sur place, entre les deux si mixte). */
  tvaBoutique?: number;
  /** CA TTC moyen par jour de présence pour les modes « au jour ». */
  caParJour?: Partial<Record<Exclude<Mode, 'boutique'>, number>>;
  emplacements?: Partial<Record<Mode, { fixeMensuel?: number; parJour?: number; pctCA?: number }>>;
  fraisParJour?: Partial<Record<Exclude<Mode, 'boutique'>, number>>;
  tauxMatiere?: number;
  /** Coût employeur mensuel d'un saisonnier à temps plein (salaire brut + charges patronales). */
  coutMensuelSaisonnier?: number;
  /** Nombre de saisonniers (équivalent temps plein) mois par mois (janvier = 0). */
  etpParMois?: Mensuel;
  remunerationDirigeant?: number;
  charges?: { libelle: string; mensuel: number; saisonnier: boolean }[];
  besoins?: AutreBesoin[];
  investissements?: { libelle: string; montant: number; dureeAmortAns: number }[];
  prets?: Pret[];
  subventions?: number;
  croissance?: [number, number];
  inflationCharges?: number;
}

const nombre = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === 'string' ? Number(v.replace(/\s/g, '').replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10000) / 10000 : undefined;
};
const texte = (v: unknown, max = 60) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const mensuel = (v: unknown, max: number): Mensuel | undefined => {
  if (!Array.isArray(v) || v.length !== 12) return undefined;
  const l = v.map((x) => nombre(x, 0, max));
  return l.every((x) => x !== undefined) ? (l as number[]) : undefined;
};
const objet = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Vérifie ce que l'IA propose. Retourne ce qui est accepté et la liste de ce qui a été refusé. */
export function normaliserComplements(brut: unknown): { ok: Complements; refus: string[] } {
  const b = objet(brut);
  const ok: Complements = {};
  const refus: string[] = [];
  const garder = <K extends keyof Complements>(cle: K, v: Complements[K] | undefined) => {
    if (!(cle in b)) return;
    if (v === undefined) refus.push(cle);
    else ok[cle] = v;
  };

  garder('clientsParMoisBoutique', mensuel(b.clientsParMoisBoutique, 5000));
  garder('joursParSemaineBoutique', nombre(b.joursParSemaineBoutique, 1, 7));
  garder('joursParMoisBoutique', nombre(b.joursParMoisBoutique, 1, 31));
  garder('tvaBoutique', nombre(b.tvaBoutique, 0.055, 0.1));
  garder('tauxMatiere', nombre(b.tauxMatiere, 0.08, 0.7));
  garder('coutMensuelSaisonnier', nombre(b.coutMensuelSaisonnier, 800, 8000));
  garder('etpParMois', mensuel(b.etpParMois, 40));
  garder('remunerationDirigeant', nombre(b.remunerationDirigeant, 0, 20000));
  garder('subventions', nombre(b.subventions, 0, 500000));
  garder('inflationCharges', nombre(b.inflationCharges, 0, 0.15));

  if ('croissance' in b) {
    const c = Array.isArray(b.croissance) ? b.croissance.map((x) => nombre(x, -0.5, 1)) : [];
    garder('croissance', c.length === 2 && c.every((x) => x !== undefined) ? (c as [number, number]) : undefined);
  }
  if ('caParJour' in b) {
    const o = objet(b.caParJour);
    const r: Complements['caParJour'] = {};
    let bon = Object.keys(o).length > 0;
    for (const [k, v] of Object.entries(o)) {
      const n = nombre(v, 0, 30000);
      if (k === 'boutique' || !MODES.includes(k as Mode) || n === undefined) bon = false;
      else r[k as Exclude<Mode, 'boutique'>] = n;
    }
    garder('caParJour', bon ? r : undefined);
  }
  if ('fraisParJour' in b) {
    const o = objet(b.fraisParJour);
    const r: Complements['fraisParJour'] = {};
    let bon = Object.keys(o).length > 0;
    for (const [k, v] of Object.entries(o)) {
      const n = nombre(v, 0, 2000);
      if (k === 'boutique' || !MODES.includes(k as Mode) || n === undefined) bon = false;
      else r[k as Exclude<Mode, 'boutique'>] = n;
    }
    garder('fraisParJour', bon ? r : undefined);
  }
  if ('emplacements' in b) {
    const o = objet(b.emplacements);
    const r: Complements['emplacements'] = {};
    let bon = Object.keys(o).length > 0;
    for (const [k, v] of Object.entries(o)) {
      if (!MODES.includes(k as Mode)) { bon = false; continue; }
      const e = objet(v);
      const fixe = e.fixeMensuel === undefined ? 0 : nombre(e.fixeMensuel, 0, 30000);
      const jour = e.parJour === undefined ? 0 : nombre(e.parJour, 0, 3000);
      const pctCA = e.pctCA === undefined ? 0 : nombre(e.pctCA, 0, 0.4);
      if (fixe === undefined || jour === undefined || pctCA === undefined) { bon = false; continue; }
      r[k as Mode] = { fixeMensuel: fixe, parJour: jour, pctCA };
    }
    garder('emplacements', bon ? r : undefined);
  }
  if ('charges' in b) {
    const l = Array.isArray(b.charges) ? b.charges.map((x) => {
      const o = objet(x);
      const libelle = texte(o.libelle);
      const m = nombre(o.mensuel, 0, 50000);
      return libelle && m !== undefined ? { libelle, mensuel: m, saisonnier: o.saisonnier === true } : undefined;
    }) : [];
    garder('charges', l.length && l.every(Boolean) ? (l as Complements['charges']) : undefined);
  }
  if ('besoins' in b) {
    const l = Array.isArray(b.besoins) ? b.besoins.map((x) => {
      const o = objet(x);
      const nature = NATURES.find((n) => n === o.nature);
      const m = nombre(o.montant, 0, 1_000_000);
      return nature && m !== undefined ? { nature, montant: m, libelle: texte(o.libelle) ?? LIBELLES_BESOINS[nature] } : undefined;
    }) : [];
    garder('besoins', l.length && l.every(Boolean) ? (l as AutreBesoin[]) : undefined);
  }
  if ('investissements' in b) {
    const l = Array.isArray(b.investissements) ? b.investissements.map((x) => {
      const o = objet(x);
      const libelle = texte(o.libelle);
      const m = nombre(o.montant, 0, 2_000_000);
      const d = nombre(o.dureeAmortAns, 0, 30);
      return libelle && m !== undefined && d !== undefined ? { libelle, montant: m, dureeAmortAns: Math.round(d) } : undefined;
    }) : [];
    garder('investissements', l.length && l.every(Boolean) ? (l as Complements['investissements']) : undefined);
  }
  if ('prets' in b) {
    const l = Array.isArray(b.prets) ? b.prets.map((x) => {
      const o = objet(x);
      const libelle = texte(o.libelle);
      const montant = o.montant === null || o.montant === undefined ? null : nombre(o.montant, 0, 2_000_000);
      const taux = nombre(o.tauxAnnuel, 0, 0.15);
      const duree = nombre(o.dureeMois, 6, 240);
      const differe = o.differeMois === undefined ? 0 : nombre(o.differeMois, 0, 24);
      return libelle && montant !== undefined && taux !== undefined && duree !== undefined && differe !== undefined
        ? { libelle, montant, tauxAnnuel: taux, dureeMois: Math.round(duree), differeMois: Math.round(differe) }
        : undefined;
    }) : [];
    // Au plus un prêt « calculé » (montant null) : celui qui boucle le plan de financement.
    const bon = l.length > 0 && l.every(Boolean) && (l as Pret[]).filter((p) => p.montant === null).length <= 1;
    garder('prets', bon ? (l as Pret[]) : undefined);
  }
  for (const k of Object.keys(b)) if (!CLES.includes(k)) refus.push(k);
  return { ok, refus };
}

const CLES = ['clientsParMoisBoutique', 'joursParSemaineBoutique', 'joursParMoisBoutique', 'tvaBoutique', 'caParJour', 'emplacements', 'fraisParJour', 'tauxMatiere',
  'coutMensuelSaisonnier', 'etpParMois', 'remunerationDirigeant', 'charges', 'besoins', 'investissements', 'prets', 'subventions', 'croissance', 'inflationCharges'];

const LIBELLES_BESOINS: Record<AutreBesoin['nature'], string> = {
  'frais-etablissement': 'Frais d’établissement',
  'depot-garantie': 'Dépôt de garantie',
  'stock-initial': 'Stock initial',
  'tresorerie-demarrage': 'Trésorerie de démarrage',
};

const cle = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

/** Ajoute les nouveaux compléments aux anciens. Les listes sont fusionnées par libellé (ou nature) ; un montant à 0 retire une charge. */
export function fusionnerComplements(avant: Complements, nouveaux: Complements): Complements {
  const r: Complements = { ...avant, ...nouveaux };
  // Jours par mois et jours par semaine s'excluent : le dernier dit l'emporte.
  if (nouveaux.joursParMoisBoutique !== undefined && nouveaux.joursParSemaineBoutique === undefined) delete r.joursParSemaineBoutique;
  if (nouveaux.joursParSemaineBoutique !== undefined && nouveaux.joursParMoisBoutique === undefined) delete r.joursParMoisBoutique;
  if (nouveaux.caParJour) r.caParJour = { ...avant.caParJour, ...nouveaux.caParJour };
  if (nouveaux.fraisParJour) r.fraisParJour = { ...avant.fraisParJour, ...nouveaux.fraisParJour };
  if (nouveaux.emplacements) r.emplacements = { ...avant.emplacements, ...nouveaux.emplacements };
  if (nouveaux.charges) {
    const m = new Map((avant.charges ?? []).map((c) => [cle(c.libelle), c]));
    for (const c of nouveaux.charges) m.set(cle(c.libelle), c);
    r.charges = [...m.values()];
  }
  if (nouveaux.besoins) {
    const m = new Map((avant.besoins ?? []).map((c) => [c.nature, c]));
    for (const c of nouveaux.besoins) m.set(c.nature, c);
    r.besoins = [...m.values()];
  }
  if (nouveaux.investissements) {
    const m = new Map((avant.investissements ?? []).map((c) => [cle(c.libelle), c]));
    for (const c of nouveaux.investissements) m.set(cle(c.libelle), c);
    r.investissements = [...m.values()].filter((c) => c.montant > 0);
  }
  return r;
}

/** Applique les compléments sur un projet (déjà construit à partir des réponses de l'entretien). */
export function appliquerComplements(projet: Projet, c: Complements): Projet {
  const p: Projet = structuredClone(projet);
  const ex = (cal: Mensuel) => versExercice(cal, p.moisDebut);
  const pdv = (id: Mode) => p.pointsDeVente.find((x) => x.id === id);

  const boutique = pdv('boutique');
  if (boutique) {
    if (c.clientsParMoisBoutique && boutique.ca.kind === 'frequentation') boutique.ca = { ...boutique.ca, clientsParJour: ex(c.clientsParMoisBoutique) };
    if (c.joursParSemaineBoutique) {
      // Jours de présence recalculés sur les mois ouverts (ceux qui avaient déjà des jours).
      const jours = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      const ouvertsEx = boutique.joursPresence.map((j) => j > 0);
      const cal = jours.map((n) => Math.round((n * c.joursParSemaineBoutique!) / 7));
      boutique.joursPresence = ex(cal).map((j, i) => (ouvertsEx[i] ? j : 0));
    }
    if (c.joursParMoisBoutique) {
      const jours = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      const ouvertsEx = boutique.joursPresence.map((j) => j > 0);
      boutique.joursPresence = ex(jours.map((n) => Math.min(n, c.joursParMoisBoutique!))).map((j, i) => (ouvertsEx[i] ? j : 0));
    }
    if (c.tvaBoutique) boutique.tauxTva = c.tvaBoutique;
  }
  for (const [id, v] of Object.entries(c.caParJour ?? {})) {
    const x = pdv(id as Mode);
    if (x) x.ca = { kind: 'parJour', caParJourTTC: v };
  }
  for (const [id, v] of Object.entries(c.fraisParJour ?? {})) {
    const x = pdv(id as Mode);
    if (x) x.fraisParJour = v;
  }
  for (const [id, v] of Object.entries(c.emplacements ?? {})) {
    const x = pdv(id as Mode);
    if (x && v) x.emplacement = { fixeMensuel: v.fixeMensuel || undefined, parJour: v.parJour || undefined, pctCA: v.pctCA || undefined };
  }
  if (c.tauxMatiere !== undefined) p.tauxMatiere = c.tauxMatiere;
  if (c.coutMensuelSaisonnier !== undefined) p.personnel = { ...p.personnel, coutMensuelEtp: c.coutMensuelSaisonnier };
  if (c.etpParMois) p.personnel = { ...p.personnel, etp: ex(c.etpParMois) };
  if (c.remunerationDirigeant !== undefined) p.personnel = { ...p.personnel, remunerationDirigeant: c.remunerationDirigeant };

  if (c.charges) {
    // Mois d'activité : au moins un point de vente présent.
    const actif = Array.from({ length: 12 }, (_, i) => p.pointsDeVente.some((x) => x.actif && x.joursPresence[i] > 0));
    const liste = [...p.chargesFixes];
    for (const ch of c.charges) {
      const i = liste.findIndex((x) => cle(x.libelle) === cle(ch.libelle));
      const ligne = { libelle: ch.libelle, mensuel: actif.map((a) => (ch.saisonnier && !a ? 0 : ch.mensuel)) };
      if (ch.mensuel === 0) { if (i >= 0) liste.splice(i, 1); }
      else if (i >= 0) liste[i] = ligne;
      else liste.push(ligne);
    }
    p.chargesFixes = liste;
  }
  if (c.besoins) {
    const liste = [...p.autresBesoins];
    for (const b of c.besoins) {
      const i = liste.findIndex((x) => x.nature === b.nature);
      if (i >= 0) liste[i] = b;
      else liste.push(b);
    }
    p.autresBesoins = liste.filter((b) => b.montant > 0);
  }
  if (c.investissements) {
    for (const inv of c.investissements) {
      const id = `interview-${cle(inv.libelle)}`;
      const i = p.investissements.findIndex((x) => x.id === id);
      const ligne = { id, libelle: inv.libelle, montant: inv.montant, dureeAmortAns: inv.dureeAmortAns };
      if (i >= 0) p.investissements[i] = ligne;
      else p.investissements.push(ligne);
    }
  }
  if (c.prets) p.financement = { ...p.financement, prets: c.prets.map((x) => ({ ...x })) };
  if (c.subventions !== undefined) p.financement = { ...p.financement, subventions: c.subventions };
  if (c.croissance) p.croissance = c.croissance;
  if (c.inflationCharges !== undefined) p.inflationCharges = c.inflationCharges;
  // Il faut toujours un prêt qui boucle le plan (montant calculé) : sinon le plan ne serait pas équilibré.
  if (!p.financement.prets.some((x) => x.montant === null)) {
    p.financement = { ...p.financement, prets: [...p.financement.prets, { libelle: 'Prêt bancaire', montant: null, tauxAnnuel: 0.041, dureeMois: 84 }] };
  }
  return p;
}

const estLoyer = (libelle: string) => cle(libelle).includes('loyer');

/**
 * Questions du questionnaire auxquelles l'interview a déjà répondu (elles ne sont pas reposées),
 * et compléments qu'une nouvelle réponse à ces questions remplace.
 */
const REMPLACE: Record<string, (c: Complements) => Complements | null> = {
  clientsJourEte: (c) => (c.clientsParMoisBoutique ? { ...c, clientsParMoisBoutique: undefined } : null),
  saisonniersEte: (c) => (c.etpParMois ? { ...c, etpParMois: undefined } : null),
  remuneration: (c) => (c.remunerationDirigeant !== undefined ? { ...c, remunerationDirigeant: undefined } : null),
  loyer: (c) => {
    const boutique = c.emplacements?.boutique;
    const charges = c.charges?.filter((x) => !estLoyer(x.libelle));
    const besoins = c.besoins?.filter((x) => x.nature !== 'depot-garantie');
    const touche = !!boutique?.fixeMensuel || charges?.length !== c.charges?.length || besoins?.length !== c.besoins?.length;
    if (!touche) return null;
    // Le loyer de la boutique vient alors de la réponse (emplacement de la boutique repris du questionnaire).
    const emplacements = { ...c.emplacements };
    delete emplacements.boutique;
    // Le dépôt de garantie suit le loyer (2 mois) : celui de l'interview est retiré avec l'ancien loyer.
    return { ...c, emplacements: Object.keys(emplacements).length ? emplacements : undefined, charges: charges?.length ? charges : undefined, besoins: besoins?.length ? besoins : undefined };
  },
  pretHonneur: (c) => {
    const prets = c.prets?.filter((x) => !cle(x.libelle).includes('honneur'));
    return prets && prets.length !== c.prets?.length ? { ...c, prets: prets.length ? prets : undefined } : null;
  },
  travaux: (c) => {
    const inv = c.investissements?.filter((x) => !/travaux|agencement|amenagement/.test(cle(x.libelle)));
    return inv && inv.length !== c.investissements?.length ? { ...c, investissements: inv.length ? inv : undefined } : null;
  },
};

/** Questions déjà couvertes par les chiffres donnés pendant l'interview. */
export function questionsCouvertes(c: Complements | undefined): string[] {
  return c ? Object.keys(REMPLACE).filter((id) => REMPLACE[id](c) !== null) : [];
}

/**
 * Une réponse donnée (ou changée) dans le questionnaire remplace le chiffre correspondant de l'interview :
 * sinon l'interview le réimposerait et la réponse n'aurait aucun effet.
 */
export function retirerRemplaces(c: Complements, questionId: string): Complements {
  const r = REMPLACE[questionId]?.(c);
  if (!r) return c;
  for (const k of Object.keys(r) as (keyof Complements)[]) if (r[k] === undefined) delete r[k];
  return r;
}
