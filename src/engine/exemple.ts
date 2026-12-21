/**
 * Projet d'exemple fictif « Les Glaces de Léa », repris de la maquette :
 * boutique en station balnéaire + marchés d'été + stands en grande surface.
 * Exercice de mars à février.
 */
import type { Projet } from './types';

export function projetExemple(): Projet {
  return {
    nom: 'Les Glaces de Léa',
    porteur: 'Léa Martin',
    ville: 'Pornic',
    moisDebut: 3,
    scenario: 'realiste',
    etePourri: false,
    tauxMatiere: 0.29,
    pointsDeVente: [
      {
        id: 'boutique',
        type: 'boutique',
        nom: 'Boutique',
        actif: true,
        joursPresence: [26, 26, 27, 28, 31, 31, 26, 26, 22, 24, 0, 0],
        ca: { kind: 'frequentation', clientsParJour: [35, 60, 95, 160, 260, 290, 110, 60, 30, 45, 0, 0], panierMoyenTTC: 6.2 },
        emplacement: { fixeMensuel: 1_600 },
        tauxTva: 0.07,
      },
      {
        id: 'marches',
        type: 'marche',
        nom: 'Marchés',
        actif: true,
        joursPresence: [0, 0, 8, 9, 9, 9, 8, 0, 0, 0, 0, 0],
        ca: { kind: 'parJour', caParJourTTC: 380 },
        emplacement: { parJour: 18 },
        fraisParJour: 25,
        tauxTva: 0.055,
      },
      {
        id: 'gms',
        type: 'stand',
        nom: 'Stands grande surface / événements',
        actif: true,
        joursPresence: [0, 2, 0, 2, 3, 3, 0, 0, 0, 4, 0, 0],
        ca: { kind: 'parJour', caParJourTTC: 600 },
        emplacement: { parJour: 50, pctCA: 0.06 },
        fraisParJour: 25,
        tauxTva: 0.055,
      },
      {
        id: 'ambulant',
        type: 'ambulant',
        nom: 'Triporteur ambulant',
        actif: false,
        joursPresence: [0, 4, 6, 10, 14, 14, 6, 2, 0, 0, 0, 0],
        ca: { kind: 'parJour', caParJourTTC: 320 },
        emplacement: { parJour: 30 },
        fraisParJour: 10,
        tauxTva: 0.055,
      },
    ],
    investissements: [
      { id: 'travaux', libelle: 'Travaux et agencement', montant: 30_000, dureeAmortAns: 10 },
      { id: 'vitrine', libelle: 'Vitrine 12 bacs', montant: 9_800, dureeAmortAns: 5, equipement: { type: 'vitrine', etat: 'neuf', sav: 'identifie', distanceSavKm: 25 } },
      { id: 'pasto', libelle: 'Pasteurisateur et turbine', montant: 21_000, dureeAmortAns: 5, equipement: { type: 'pasteurisateur', etat: 'neuf', sav: 'identifie', distanceSavKm: 25 } },
      {
        id: 'italienne',
        libelle: 'Machine à glace italienne',
        montant: 1_000,
        dureeAmortAns: 5,
        equipement: { type: 'machine-italienne', etat: 'occasion', ageAns: 9, revisionFaite: false, capaciteParHeure: 120, sav: 'inconnu' },
      },
      { id: 'froid', libelle: 'Conservateurs et froid', montant: 6_200, dureeAmortAns: 5 },
      { id: 'petit', libelle: 'Petit matériel', montant: 3_200, dureeAmortAns: 3 },
      { id: 'mobilier', libelle: 'Mobilier et enseigne', montant: 7_800, dureeAmortAns: 5 },
      { id: 'caisse', libelle: 'Caisse et informatique', montant: 1_900, dureeAmortAns: 3 },
    ],
    autresBesoins: [
      { libelle: 'Frais d’établissement', montant: 2_400, nature: 'frais-etablissement' },
      { libelle: 'Dépôt de garantie', montant: 2_600, nature: 'depot-garantie' },
      { libelle: 'Stock initial', montant: 3_500, nature: 'stock-initial' },
      { libelle: 'Trésorerie de démarrage', montant: 12_000, nature: 'tresorerie-demarrage' },
    ],
    financement: {
      apport: 34_000,
      subventions: 0,
      prets: [
        { libelle: 'Prêt d’honneur (0 %, 5 ans)', montant: 10_000, tauxAnnuel: 0, dureeMois: 60 },
        { libelle: 'Prêt bancaire', montant: null, tauxAnnuel: 0.041, dureeMois: 84 },
      ],
    },
    chargesFixes: [
      { libelle: 'Énergie', mensuel: [320, 340, 400, 500, 580, 580, 440, 340, 280, 300, 200, 200] },
      { libelle: 'Assurances', mensuel: Array(12).fill(110) },
      { libelle: 'Expert-comptable', mensuel: Array(12).fill(190) },
      { libelle: 'Téléphone et internet', mensuel: Array(12).fill(70) },
      { libelle: 'Communication et divers', mensuel: [550, 550, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150] },
    ],
    personnel: {
      coutMensuelEtp: 2_350,
      etp: [1, 1, 2, 3, 4, 4, 2, 1, 0.5, 1, 0, 0],
      remunerationDirigeant: 2_000,
    },
    croissance: [0.08, 0.05],
    inflationCharges: 0.03,
    actionsCoach: [],
  };
}
