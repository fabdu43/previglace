/**
 * Contrôle du matériel : prix, état, SAV, capacité de production face au pic de ventes.
 */
import { CATALOGUE, COEF_SCENARIO, POINTE, PROVISION_DEPANNAGE_ANNUELLE } from './references';
import type { Alerte, Investissement, Projet } from './types';

export interface ControleCapacite {
  capaciteParHeure: number;
  picParHeure: number;
  manqueParHeure: number;
  suffisante: boolean;
}

/** Pic de portions par heure estimé (samedi du mois le plus fort, heure de pointe). */
export function picPortionsParHeure(projet: Projet): number {
  const coef = COEF_SCENARIO[projet.scenario];
  let maxClients = 0;
  for (const p of projet.pointsDeVente) {
    if (!p.actif || p.ca.kind !== 'frequentation') continue;
    maxClients = Math.max(maxClients, ...p.ca.clientsParJour);
  }
  return Math.round(maxClients * coef * POINTE.coefSamedi * POINTE.partHeurePointe * POINTE.portionsParClient);
}

export function controleCapacite(projet: Projet): ControleCapacite | null {
  const machines = projet.investissements.filter((i) => i.equipement?.type === 'machine-italienne');
  if (!machines.length) return null;
  const capaciteParHeure = machines.reduce((s, m) => s + (m.equipement?.capaciteParHeure ?? 0), 0);
  const picParHeure = picPortionsParHeure(projet);
  return { capaciteParHeure, picParHeure, manqueParHeure: Math.max(0, picParHeure - capaciteParHeure), suffisante: capaciteParHeure >= picParHeure };
}

/** Questions et alertes pour un équipement donné. */
export function controleEquipement(inv: Investissement): Alerte[] {
  const eq = inv.equipement;
  if (!eq) return [];
  const ref = CATALOGUE[eq.type];
  const a: Alerte[] = [];
  if (ref.prixNeufMin > 0 && inv.montant < ref.prixNeufMin * 0.5) {
    a.push({
      code: `prix-bas:${inv.id}`,
      gravite: 'attention',
      titre: `${inv.libelle} : prix très bas`,
      detail: `${fmt(inv.montant)}, c’est très en dessous du neuf (${fmt(ref.prixNeufMin)} à ${fmt(ref.prixNeufMax)}). Vérifie l’état, l’âge, la révision et qui assure le SAV.`,
      banquier: `${inv.libelle} : prix d’achat de ${fmt(inv.montant)}, très en dessous du prix du neuf (${fmt(ref.prixNeufMin)} à ${fmt(ref.prixNeufMax)}).`,
    });
  }
  if (eq.etat === 'occasion' && !eq.revisionFaite) {
    a.push({
      code: `revision:${inv.id}`,
      gravite: 'attention',
      titre: `${inv.libelle} d’occasion sans révision`,
      detail: `${eq.ageAns ? `Environ ${eq.ageAns} ans, s` : 'S'}ans révision connue : demande une révision avec facture avant l’achat, le banquier la regardera.`,
      banquier: `${inv.libelle} d’occasion${eq.ageAns ? ` (environ ${eq.ageAns} ans)` : ''}, sans révision documentée à ce jour.`,
    });
  }
  if (eq.sav === 'inconnu') {
    a.push({
      code: `sav:${inv.id}`,
      gravite: 'bloquant',
      titre: `${inv.libelle} : aucun SAV identifié`,
      detail: `Une panne un samedi d’août, c’est une journée de chiffre perdue. Trouve un frigoriste qui répare ce type de machine, avec ses frais de déplacement et son délai en été. En attendant, une provision de ${fmt(PROVISION_DEPANNAGE_ANNUELLE)} par an est ajoutée aux charges.`,
      banquier: `${inv.libelle} : service après-vente non identifié à ce jour. Une provision pour dépannage de ${fmt(PROVISION_DEPANNAGE_ANNUELLE)} par an est intégrée aux charges.`,
    });
  } else if (eq.distanceSavKm && eq.distanceSavKm > 60) {
    a.push({
      code: `sav-loin:${inv.id}`,
      gravite: 'attention',
      titre: `${inv.libelle} : SAV à ${eq.distanceSavKm} km`,
      detail: 'Vérifie le délai d’intervention en pleine saison et le coût du déplacement.',
      banquier: `${inv.libelle} : service après-vente situé à ${eq.distanceSavKm} km.`,
    });
  }
  return a;
}

/**
 * Regroupe les alertes de même nature quand plusieurs équipements sont concernés
 * (« 3 équipements sans SAV » plutôt que trois alertes identiques).
 */
function regrouper(alertes: Alerte[]): Alerte[] {
  const parNature = new Map<string, Alerte[]>();
  for (const al of alertes) {
    const nature = al.code.split(':')[0];
    parNature.set(nature, [...(parNature.get(nature) ?? []), al]);
  }
  const noms = (l: Alerte[]) => l.map((x) => x.titre.split(' : ')[0].replace(/ d’occasion sans révision$/, '')).join(', ');
  const TITRES: Record<string, (n: number) => [string, string, string]> = {
    'prix-bas': (n) => [`${n} équipements à un prix très bas`, 'Prix très en dessous du neuf : vérifie l’état, l’âge, la révision et qui assure le SAV de chacun.', 'Équipements acquis très en dessous du prix du neuf.'],
    revision: (n) => [`${n} équipements d’occasion sans révision`, 'Demande une révision avec facture avant l’achat : le banquier la regardera.', 'Équipements d’occasion sans révision documentée à ce jour.'],
    sav: (n) => [`${n} équipements sans SAV identifié`, `Une panne un samedi d’août, c’est une journée de chiffre perdue. Trouve un frigoriste qui répare ce matériel, avec ses frais de déplacement et son délai en été. En attendant, une provision de ${fmt(PROVISION_DEPANNAGE_ANNUELLE)} par an et par machine de production est ajoutée aux charges.`, `Service après-vente non identifié à ce jour. Une provision pour dépannage de ${fmt(PROVISION_DEPANNAGE_ANNUELLE)} par an et par machine de production est intégrée aux charges.`],
  };
  const sortie: Alerte[] = [];
  for (const [nature, l] of parNature) {
    const t = TITRES[nature];
    if (l.length < 2 || !t) { sortie.push(...l); continue; }
    const [titre, detail, banquier] = t(l.length);
    sortie.push({ code: `${nature}:plusieurs`, gravite: l.some((x) => x.gravite === 'bloquant') ? 'bloquant' : 'attention', titre, detail: `${noms(l)}. ${detail}`, banquier: `${noms(l)}. ${banquier}` });
  }
  return sortie;
}

export function controleMateriel(projet: Projet): Alerte[] {
  const a = regrouper(projet.investissements.flatMap(controleEquipement));
  const cap = controleCapacite(projet);
  if (cap && !cap.suffisante) {
    a.push({
      code: 'capacite',
      gravite: 'bloquant',
      titre: 'Machine sous-dimensionnée',
      detail: `Ta machine sort environ ${cap.capaciteParHeure} portions par heure, tu en prévois ${cap.picParHeure} au pic. Il manque ${cap.manqueParHeure} portions par heure : file d’attente et clients perdus.`,
      banquier: `Capacité de production d’environ ${cap.capaciteParHeure} portions par heure pour un pic prévu de ${cap.picParHeure} portions par heure.`,
    });
  }
  return a;
}

const fmt = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;
