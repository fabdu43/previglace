/** Prix d'un matériel (un exemplaire) : du petit occasion au gros neuf. */
export const PRIX_MATERIEL = [0, 200, 300, 500, 800, 1_000, 1_500, 2_000, 2_500, 3_000, 4_000, 5_000, 6_000, 7_000, 8_000, 9_000, 10_000, 11_000, 12_000, 14_000, 16_000, 18_000, 20_000, 25_000, 30_000, 40_000];

/**
 * Choix proposés dans les listes déroulantes des questions chiffrées (diagnostic gratuit et entretien).
 * Beaucoup de valeurs, des petits montants aux gros, pour que chacun trouve la sienne ;
 * une saisie libre reste toujours possible (« Autre montant »).
 */
import type { Reponses } from './diagnostic';

type CleNombre = Exclude<{ [K in keyof Reponses]-?: Reponses[K] extends number ? K : never }[keyof Reponses], 'moisOuverture' | 'moisFermeture'>;

const serie = (de: number, a: number) => Array.from({ length: a - de + 1 }, (_, i) => de + i);

export const LISTES: Record<CleNombre, number[]> = {
  loyer: [0, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1_000, 1_200, 1_500, 1_800, 2_000, 2_500, 3_000, 4_000, 5_000],
  travaux: [0, 500, 1_000, 2_000, 3_000, 4_000, 5_000, 6_000, 8_000, 10_000, 12_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000, 80_000, 100_000, 150_000],
  materielBudget: [1_000, 2_000, 3_000, 5_000, 7_500, 10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000, 70_000, 80_000, 100_000, 120_000, 150_000],
  apport: [0, 1_000, 2_000, 3_000, 5_000, 7_500, 10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000, 60_000, 80_000, 100_000, 150_000],
  pretHonneur: [0, 2_000, 3_000, 5_000, 8_000, 10_000, 15_000, 20_000, 25_000, 30_000, 40_000, 50_000],
  remuneration: [0, 300, 500, 800, 1_000, 1_200, 1_500, 1_800, 2_000, 2_500, 3_000, 3_500, 4_000, 5_000],
  clientsJourEte: [20, 30, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 800, 1_000, 1_500],
  panierTTC: [2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 9, 10, 12, 15],
  marchesParSemaine: serie(1, 10),
  joursStandsParAn: [1, 2, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150],
  sortiesAmbulantParMoisEte: [2, 4, 6, 8, 10, 12, 15, 18, 20, 22, 26, 30],
  saisonniersEte: serie(0, 8),
};

export function estCleListe(k: string): k is CleNombre {
  return k in LISTES;
}
