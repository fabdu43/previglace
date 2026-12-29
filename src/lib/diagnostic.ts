/**
 * Diagnostic gratuit : un questionnaire à cases transformé en projet complet,
 * calculé par le moteur, sans aucun appel à l'IA (coût nul, tourne dans le navigateur).
 */
import { investissementsMateriel, materielDepuisBudget, type LigneMateriel, type Produit } from './materiel';
import { calculer, controlesBanquier, REPERES, tresoreriePlusBasse, diagnostic as diagCoach, projetExemple, versExercice, type Alerte, type Investissement, type PointDeVente, type Projet } from '@/engine';

export type Zone = 'bord-de-mer' | 'centre-ville' | 'montagne' | 'campagne';

export interface Reponses {
  boutique: boolean;
  marches: boolean;
  stands: boolean;
  ambulant: boolean;
  zone: Zone;
  /** Mois d'ouverture et de fermeture (1 = janvier … 12 = décembre), fermeture comprise. Janvier → décembre = toute l'année. */
  moisOuverture: number;
  moisFermeture: number;
  clientsJourEte: number; // boutique, un jour moyen d'août (le plus gros mois)
  panierTTC: number;
  loyer: number; // HT par mois
  marchesParSemaine: number; // en saison
  joursStandsParAn: number;
  sortiesAmbulantParMoisEte: number;
  /** Ce que le glacier veut vendre (plusieurs choix) : décide du matériel proposé. */
  produits: Produit[];
  /** Diagnostic gratuit : budget total du matériel, état et SAV, sans détail machine par machine. */
  materielBudget: number;
  materielEtat: 'neuf' | 'occasion' | 'mixte';
  /** null = pas encore répondu (compté comme sans SAV). */
  materielSavConnu: boolean | null;
  /** Entretien : le matériel détaillé, machine par machine (remplace le budget global). */
  materiel?: LigneMateriel[];
  travaux: number;
  apport: number;
  pretHonneur: number;
  remuneration: number; // par mois, charges comprises
  saisonniersEte: number;
}

export const REPONSES_PAR_DEFAUT: Reponses = {
  boutique: true,
  marches: false,
  stands: false,
  ambulant: false,
  zone: 'bord-de-mer',
  moisOuverture: 3,
  moisFermeture: 10,
  clientsJourEte: 250,
  panierTTC: 6,
  loyer: 1_500,
  marchesParSemaine: 2,
  joursStandsParAn: 10,
  sortiesAmbulantParMoisEte: 12,
  produits: ['italienne', 'bac'],
  materielBudget: 50_000,
  materielEtat: 'neuf',
  materielSavConnu: null,
  travaux: 25_000,
  apport: 25_000,
  pretHonneur: 0,
  remuneration: 1_800,
  saisonniersEte: 2,
};

/**
 * Fréquentation relative par mois calendaire (janvier = 0), 1 = août, le plus gros mois.
 * Les mois en bord de saison (juin, septembre) sont petits, comme sur le terrain.
 * ⚠️ Valeurs d'exemple, à remplacer par les références métier.
 */
export const SAISON: Record<Zone, number[]> = {
  'bord-de-mer': [0.03, 0.04, 0.08, 0.15, 0.25, 0.45, 0.8, 1, 0.3, 0.12, 0.05, 0.06],
  'centre-ville': [0.15, 0.18, 0.3, 0.45, 0.6, 0.8, 0.95, 1, 0.6, 0.35, 0.2, 0.3],
  montagne: [0.45, 0.5, 0.3, 0.25, 0.2, 0.45, 0.85, 1, 0.3, 0.12, 0.15, 0.55],
  campagne: [0.08, 0.1, 0.2, 0.35, 0.5, 0.7, 0.9, 1, 0.45, 0.25, 0.12, 0.15],
};

/** Mois calendaires ouverts (janvier = 0), de l'ouverture à la fermeture comprise, même à cheval sur l'année (novembre → février). */
export function moisOuverts(ouverture: number, fermeture: number): number[] {
  const o = ouverture - 1;
  const n = ((fermeture - 1 - o + 12) % 12) + 1;
  return Array.from({ length: n }, (_, i) => (o + i) % 12);
}

const JOURS_MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const ETE = [5, 6, 7]; // juin, juillet, août
const SAISON_MARCHES = [4, 5, 6, 7, 8]; // mai à septembre
const MOIS_STANDS = [3, 5, 6, 7, 11]; // avril, juin, juillet, août, décembre

const cal = (f: (m: number) => number) => Array.from({ length: 12 }, (_, m) => f(m));

export function projetDepuisReponses(r: Reponses): Projet {
  const base = projetExemple();
  const ouverts = moisOuverts(r.moisOuverture, r.moisFermeture);
  // L'exercice démarre au mois d'ouverture (janvier si ouvert toute l'année).
  const moisDebut = ouverts.length === 12 ? 1 : r.moisOuverture;
  const ex = (c: number[]) => versExercice(c, moisDebut);
  const joursBoutique = cal((m) => (ouverts.includes(m) ? Math.round((JOURS_MOIS[m] * 6) / 7) : 0));

  const pdv: PointDeVente[] = [];
  if (r.boutique) {
    pdv.push({
      id: 'boutique', type: 'boutique', nom: 'Boutique', actif: true,
      joursPresence: ex(joursBoutique),
      ca: { kind: 'frequentation', clientsParJour: ex(cal((m) => Math.round(r.clientsJourEte * SAISON[r.zone][m]))), panierMoyenTTC: r.panierTTC },
      emplacement: { fixeMensuel: r.loyer },
      tauxTva: 0.07,
    });
  }
  if (r.marches) {
    pdv.push({
      id: 'marches', type: 'marche', nom: 'Marchés', actif: true,
      joursPresence: ex(cal((m) => (SAISON_MARCHES.includes(m) ? Math.min(JOURS_MOIS[m], Math.round(r.marchesParSemaine * 4.3)) : 0))),
      ca: { kind: 'parJour', caParJourTTC: 380 },
      emplacement: { parJour: 18 }, fraisParJour: 25, tauxTva: 0.055,
    });
  }
  if (r.stands) {
    const parMois = r.joursStandsParAn / MOIS_STANDS.length;
    pdv.push({
      id: 'stands', type: 'stand', nom: 'Stands grande surface / événements', actif: true,
      joursPresence: ex(cal((m) => (MOIS_STANDS.includes(m) ? Math.min(JOURS_MOIS[m], Math.round(parMois)) : 0))),
      ca: { kind: 'parJour', caParJourTTC: 600 },
      emplacement: { parJour: 50, pctCA: 0.06 }, fraisParJour: 25, tauxTva: 0.055,
    });
  }
  if (r.ambulant) {
    pdv.push({
      id: 'ambulant', type: 'ambulant', nom: 'Vente ambulante', actif: true,
      joursPresence: ex(cal((m) => Math.min(JOURS_MOIS[m], Math.round(r.sortiesAmbulantParMoisEte * SAISON[r.zone][m] * (ouverts.includes(m) ? 1 : 0))))),
      ca: { kind: 'parJour', caParJourTTC: 320 },
      emplacement: { parJour: 30 }, fraisParJour: 10, tauxTva: 0.055,
    });
  }

  const inv: Investissement[] = [];
  if (r.travaux > 0) inv.push({ id: 'travaux', libelle: 'Travaux et agencement', montant: r.travaux, dureeAmortAns: 10 });
  inv.push(...investissementsMateriel(r.materiel ?? materielDepuisBudget(r.produits, r.ambulant, r.materielBudget, r.materielEtat, r.materielSavConnu)));

  const etp = cal((m) => (ETE.includes(m) ? r.saisonniersEte : ouverts.includes(m) && r.saisonniersEte > 0 ? 0.5 : 0));

  return {
    ...base,
    nom: 'Mon projet de glacier',
    porteur: '',
    ville: '',
    moisDebut,
    scenario: 'realiste',
    etePourri: false,
    pointsDeVente: pdv,
    investissements: inv,
    financement: {
      apport: r.apport,
      subventions: 0,
      prets: [
        ...(r.pretHonneur > 0 ? [{ libelle: 'Prêt d’honneur (0 %, 5 ans)', montant: r.pretHonneur, tauxAnnuel: 0, dureeMois: 60 }] : []),
        { libelle: 'Prêt bancaire', montant: null, tauxAnnuel: 0.041, dureeMois: 84 },
      ],
    },
    chargesFixes: base.chargesFixes.map((c) => ({ ...c, mensuel: c.libelle === 'Énergie' ? ex(cal((m) => (ouverts.includes(m) ? 300 + 300 * SAISON[r.zone][m] : 150))) : c.mensuel })),
    personnel: { coutMensuelEtp: 2_350, etp: ex(etp), remunerationDirigeant: r.remuneration },
    // Dépôt de garantie calculé sur le loyer (modifiable ensuite dans Mes hypothèses).
    autresBesoins: base.autresBesoins.map((b) => (b.nature === 'depot-garantie' ? { ...b, montant: r.boutique ? r.loyer * REPERES.moisDepotGarantie : 0 } : b)),
    actionsCoach: [],
    textes: {},
  };
}

export interface ResultatDiagnostic {
  projet: Projet;
  problemes: Alerte[]; // bloquants d'abord, puis points d'attention
  pointsForts: Alerte[];
  tresorerieMin: number;
  moisDifficiles: number;
}

export function lancerDiagnostic(r: Reponses): ResultatDiagnostic {
  const projet = projetDepuisReponses(r);
  const res = calculer(projet);
  const alertes = controlesBanquier(projet, res);
  const ordre = { bloquant: 0, attention: 1, ok: 2 };
  const problemes = alertes.filter((a) => a.gravite !== 'ok').sort((a, b) => ordre[a.gravite] - ordre[b.gravite]);
  const d = diagCoach(projet, res);
  return {
    projet,
    problemes,
    pointsForts: alertes.filter((a) => a.gravite === 'ok'),
    tresorerieMin: tresoreriePlusBasse(res).montant,
    moisDifficiles: d.flux.filter((v) => v < 0).length,
  };
}
