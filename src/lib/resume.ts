import { actionsRetenues, calculer, controlesBanquier, diagnostic, MOIS_LONGS, tresoreriePlusBasse, verdict, type Projet } from '@/engine';
import { eur, pct } from './format';

/**
 * Résumé chiffré du projet, produit par le moteur, que l'on donne à l'IA.
 * L'IA lit et commente ces chiffres ; elle ne les calcule jamais.
 */
export function resumePourIA(projet: Projet): string {
  const r = calculer(projet);
  const alertes = controlesBanquier(projet, r);
  const d = diagnostic(projet, r);
  const a1 = r.annees[0];
  const l: string[] = [];
  l.push(`Projet : ${projet.nom} (${projet.porteur}, ${projet.ville}). Exercice démarrant en ${MOIS_LONGS[projet.moisDebut - 1]}. Scénario : ${projet.scenario}${projet.etePourri ? ', test été pourri actif' : ''}.`);
  l.push(`Statut et fiscalité (calculés par le moteur) : ${r.fiscal.libelle}, ${r.fiscal.regime === 'micro' ? 'micro-entreprise (cotisations sur le CA, pas d’IS)' : r.fiscal.regime === 'ir' ? 'impôt sur le revenu (pas d’IS, cotisations du dirigeant sur son revenu)' : 'impôt sur les sociétés'}, TVA : ${r.fiscal.tva}. ${r.fiscal.hypotheses.join(' ')}`);
  l.push(`Verdict du tableau de bord : ${verdict(r, alertes).titre}.`);
  l.push(`Modes de vente actifs : ${projet.pointsDeVente.filter((p) => p.actif).map((p) => p.nom).join(', ')}.`);
  l.push(`Besoin total : ${eur(r.plan.totalBesoins)}. Ressources : ${r.plan.ressources.map((x) => `${x.libelle} ${eur(x.montant)}`).join(', ')}.`);
  l.push(`Mensualités : ${r.prets.map((p) => `${p.libelle} ${eur(p.mensualite)}`).join(', ')}.`);
  for (const a of r.annees) {
    l.push(`Année ${a.annee} : CA HT ${eur(a.ca)}, marge brute ${eur(a.margeBrute)} (${pct(a.margeBrute / Math.max(1, a.ca))}), EBE ${eur(a.ebe)}, résultat ${eur(a.resultatNet)}${a.impot ? ` (après IS ${eur(a.impot)})` : ''}, CAF ${eur(a.caf)}${a.prelevements ? `, prélèvements du dirigeant ${eur(a.prelevements)}, CAF après prélèvements ${eur(a.cafDisponible)}` : ''}, annuités ${eur(a.annuitesEmprunts)}.`);
  }
  const bas = tresoreriePlusBasse(r);
  l.push(`Trésorerie au plus bas (solde de départ compris) : ${eur(bas.montant)} ${bas.moment}. Solde de départ : ${eur(r.plan.tresorerieInitiale)}.`);
  l.push(`Trésorerie fin de mois année 1 : ${r.mois.slice(0, 12).map((m) => `${m.libelle} ${eur(m.tresorerieFin)}`).join(', ')}.`);
  l.push(`Seuil de rentabilité année 1 : ${eur(r.seuil.caSeuil)} de CA HT${r.seuil.moisAtteint ? `, atteint en ${r.seuil.moisAtteint}` : ', non atteint'}.`);
  l.push(`Investissements : ${r.investissements.map((i) => `${i.libelle} ${eur(i.montant)}${i.equipement ? ` (${i.equipement.etat}, SAV ${i.equipement.sav})` : ''}`).join(' ; ')}.`);
  l.push(`Contrôles : ${alertes.map((a) => `[${a.gravite}] ${a.titre} : ${a.detail}`).join(' | ')}`);
  l.push(`Coach : ${d.explication}`);
  const actions = actionsRetenues(projet);
  if (actions.length) l.push(`Actions d’hiver retenues : ${actions.map((a) => a.nom).join(', ')}.`);
  const textes = Object.entries(projet.textes ?? {}).filter(([k, v]) => k !== 'pieces' && v.trim());
  if (textes.length) l.push(`Textes déjà rédigés par le porteur : ${textes.map(([k, v]) => `${k} : ${v.slice(0, 600)}`).join(' | ')}`);
  return l.join('\n');
}
