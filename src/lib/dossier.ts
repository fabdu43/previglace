/**
 * Textes du dossier banque déduits des chiffres (moyens, structure juridique) et contrôle des parties vides.
 * Une partie jamais écrite (undefined) est préremplie ; une partie vidée volontairement ('') reste vide et est signalée.
 */
import { CATALOGUE, LIBELLES_STATUT, type Projet, type ResultatPrevisionnel } from '@/engine';
import { lireReponses } from './entretien';
import { eur } from './format';

export const SECTIONS_BP: { id: string; titre: string; aide: string }[] = [
  { id: 'porteur', titre: 'Le porteur de projet', aide: 'Ton parcours, ton expérience en glacier ou en commerce, ta formation, ta motivation.' },
  { id: 'projet', titre: 'Le projet', aide: 'Ton concept, tes produits, ta gamme, ton positionnement prix, tes horaires.' },
  { id: 'marche', titre: 'Le marché et la concurrence', aide: 'Ta zone, ta clientèle, les glaciers concurrents, les flux de passage.' },
  { id: 'commercial', titre: 'Stratégie commerciale et communication', aide: 'Comment tu fais venir les clients et comment tu les fais revenir.' },
  { id: 'moyens', titre: 'Moyens : local, équipements, fournisseurs, équipe', aide: 'Le local, le matériel retenu, tes fournisseurs, ton équipe et les saisonniers.' },
  { id: 'juridique', titre: 'Structure juridique, fiscale et sociale', aide: 'Statut retenu (SAS, SARL…), régime fiscal, ton statut social.' },
];

export function texteMoyens(projet: Projet): string {
  const r = lireReponses(projet);
  const l: string[] = [];
  const boutique = projet.pointsDeVente.find((p) => p.actif && p.type === 'boutique');
  if (boutique?.emplacement.fixeMensuel) l.push(`Local : boutique louée ${eur(boutique.emplacement.fixeMensuel)} par mois${projet.ville ? ` à ${projet.ville}` : ''}.`);
  const autres = projet.pointsDeVente.filter((p) => p.actif && p.type !== 'boutique').map((p) => p.nom.toLowerCase());
  if (autres.length) l.push(`Autres points de vente : ${autres.join(', ')}.`);
  const travaux = projet.investissements.filter((i) => !i.equipement && /travaux|agencement/i.test(i.libelle));
  if (travaux.length) l.push(`Travaux et agencement : ${eur(travaux.reduce((s, i) => s + i.montant, 0))} HT.`);
  const eq = projet.investissements.filter((i) => i.equipement);
  if (eq.length) {
    l.push(`Équipements : ${eq.map((i) => {
      const e = i.equipement!;
      const sav = e.sav === 'identifie' ? 'service après-vente identifié' : 'service après-vente à identifier';
      return `${i.libelle || CATALOGUE[e.type].libelle} (${e.etat === 'occasion' ? 'occasion' : 'neuf'}, ${eur(i.montant)} HT, ${sav})`;
    }).join(' ; ')}.`);
  }
  const autresInv = projet.investissements.filter((i) => !i.equipement && !/travaux|agencement/i.test(i.libelle) && i.montant > 0);
  if (autresInv.length) l.push(`Autres investissements : ${autresInv.map((i) => `${i.libelle} (${eur(i.montant)} HT)`).join(' ; ')}.`);
  if (r.fournisseurs?.trim()) l.push(`Fournisseurs : ${r.fournisseurs.trim()}`);
  const pic = Math.max(0, ...projet.personnel.etp);
  const moisAvec = projet.personnel.etp.filter((x) => x > 0).length;
  l.push(pic > 0
    ? `Équipe : le dirigeant, avec jusqu’à ${pic.toLocaleString('fr-FR')} salarié${pic > 1 ? 's' : ''} en équivalent temps plein au plus fort de la saison (${moisAvec} mois avec du personnel).`
    : 'Équipe : le dirigeant seul, sans salarié.');
  return l.join('\n');
}

export function texteJuridiqueAuto(r: ResultatPrevisionnel): string {
  return r.fiscal.statut === 'nsp' ? 'Statut juridique à définir avec un expert-comptable.' : `Statut envisagé : ${LIBELLES_STATUT[r.fiscal.statut].toLowerCase()}, à valider avec un expert-comptable.`;
}

/** Texte d'une partie du dossier : celui du porteur, sinon celui déduit des chiffres. */
export function texteSection(projet: Projet, r: ResultatPrevisionnel, id: string): string {
  const t = projet.textes?.[id];
  if (t !== undefined) return t;
  if (id === 'moyens') return texteMoyens(projet);
  if (id === 'juridique') return texteJuridiqueAuto(r);
  return '';
}

export function sectionsVides(projet: Projet, r: ResultatPrevisionnel): { id: string; titre: string }[] {
  return SECTIONS_BP.filter((s) => !texteSection(projet, r, s.id).trim());
}
