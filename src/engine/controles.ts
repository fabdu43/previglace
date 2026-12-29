/**
 * Contrôles « regard du banquier » : ce que la banque va vérifier, signalé avant l'export.
 * Chaque alerte a deux textes : `detail` pour le client (tutoiement, conseil) et `banquier`
 * pour le dossier (ton professionnel, sans consigne).
 */
import type { ResultatPrevisionnel } from './calcul';
import { controleMateriel } from './materiel';
import { FISCAL, MOIS_LONGS, REPERES, SEUILS } from './references';
import type { Alerte, Projet } from './types';

const pct = (v: number) => `${Math.round(v * 100)} %`;
const eur = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;

/** Trésorerie au plus bas sur l'année 1, solde de départ compris. */
export function tresoreriePlusBasse(r: ResultatPrevisionnel): { montant: number; moment: string } {
  let montant = r.plan.tresorerieInitiale;
  let moment = 'au départ';
  for (const m of r.mois.slice(0, 12)) {
    if (m.tresorerieFin < montant) {
      montant = m.tresorerieFin;
      moment = `fin ${MOIS_LONGS[m.calendaire]}`;
    }
  }
  return { montant, moment };
}

/** Panier moyen boutique hors des repères habituels. */
function controlePanier(projet: Projet): Alerte[] {
  const out: Alerte[] = [];
  for (const p of projet.pointsDeVente) {
    if (!p.actif || p.ca.kind !== 'frequentation') continue;
    const v = p.ca.panierMoyenTTC;
    const prix = `${v.toLocaleString('fr-FR')} €`;
    const rep = `${REPERES.panierBoutiqueMin.toLocaleString('fr-FR')} à ${REPERES.panierBoutiqueMax} €`;
    if (v > REPERES.panierBoutiqueMax) {
      out.push({
        code: `panier:${p.id}`, gravite: 'attention', titre: `Panier moyen de ${prix} : au-dessus des repères`,
        detail: `Le repère habituel en boutique est de ${rep} TTC. Justifie ce panier par ta carte (coupes, pots à emporter, boissons) ou baisse-le : le banquier le comparera aux autres glaciers.`,
        banquier: `Panier moyen retenu de ${prix} TTC, au-dessus de la fourchette habituelle de ${rep} constatée en boutique.`,
      });
    } else if (v < REPERES.panierBoutiqueMin) {
      out.push({
        code: `panier:${p.id}`, gravite: 'attention', titre: `Panier moyen de ${prix} : bas`,
        detail: `Le repère habituel en boutique est de ${rep} TTC. Vérifie tes prix : avec un panier bas, il faut beaucoup de clients pour couvrir les charges.`,
        banquier: `Panier moyen retenu de ${prix} TTC, en dessous de la fourchette habituelle de ${rep} : hypothèse prudente sur les prix.`,
      });
    }
  }
  return out;
}

export function controlesBanquier(projet: Projet, r: ResultatPrevisionnel): Alerte[] {
  const a: Alerte[] = [];
  const besoin = r.plan.totalBesoins;
  const a1 = r.annees[0];

  // Apport
  const partApport = besoin > 0 ? projet.financement.apport / besoin : 1;
  if (projet.financement.apport <= 0) {
    a.push({ code: 'apport', gravite: 'bloquant', titre: 'Aucun apport personnel', detail: 'Un apport nul est jugé rédhibitoire par les banques. Vise autour de 30 % du besoin total.', banquier: 'Le projet ne comporte pas d’apport personnel.' });
  } else if (partApport < SEUILS.apportMini) {
    a.push({ code: 'apport', gravite: 'bloquant', titre: `Apport de ${pct(partApport)} seulement`, detail: 'Les banques attendent autour de 30 % du besoin total. Cherche un prêt d’honneur ou réduis l’investissement.', banquier: `L’apport personnel représente ${pct(partApport)} du besoin total, en dessous des 30 % habituellement attendus.` });
  } else if (partApport < SEUILS.apportCible - 0.05) {
    a.push({ code: 'apport', gravite: 'attention', titre: `Apport de ${pct(partApport)}`, detail: 'Un peu en dessous des 30 % attendus. Un prêt d’honneur peut renforcer tes fonds propres.', banquier: `L’apport personnel représente ${pct(partApport)} du besoin total, légèrement en dessous des 30 % habituels.` });
  } else {
    a.push({ code: 'apport', gravite: 'ok', titre: `Apport de ${pct(partApport)}`, detail: 'Proche ou au-dessus des 30 % attendus par les banques.', banquier: `Apport personnel de ${pct(partApport)} du besoin total.` });
  }

  // Endettement
  const emprunts = r.prets.reduce((s, p) => s + p.montant, 0);
  const endettement = besoin > 0 ? emprunts / besoin : 0;
  if (endettement > SEUILS.endettementMax) {
    a.push({ code: 'endettement', gravite: 'attention', titre: `Emprunts à ${pct(endettement)} du besoin`, detail: 'Au-delà de 70 % d’endettement, le dossier devient difficile à faire accepter.', banquier: `Les emprunts financent ${pct(endettement)} du besoin total.` });
  }

  // Statut et TVA : plafonds sur les 3 années
  const caMax = Math.max(...r.annees.map((x) => x.ca));
  const anneeMax = r.annees.find((x) => x.ca === caMax)?.annee ?? 1;
  if (r.fiscal.regime === 'micro' && caMax > FISCAL.plafondMicroVente) {
    a.push({ code: 'plafond-micro', gravite: 'bloquant', titre: `Plafond de la micro-entreprise dépassé en année ${anneeMax}`, detail: `${eur(caMax)} de ventes prévues, au-delà des ${eur(FISCAL.plafondMicroVente)} autorisés. Choisis un autre statut (entreprise individuelle au réel, SASU, SARL) avec ton expert-comptable.`, banquier: `Le chiffre d’affaires prévu en année ${anneeMax} (${eur(caMax)}) dépasse le plafond de la micro-entreprise (${eur(FISCAL.plafondMicroVente)}) : le statut devra évoluer.` });
  }
  if (r.fiscal.tva === 'franchise') {
    if (caMax > FISCAL.franchiseTvaMajore) {
      a.push({ code: 'franchise-tva', gravite: 'bloquant', titre: `Franchise de TVA impossible en année ${anneeMax}`, detail: `${eur(caMax)} de ventes prévues : au-delà de ${eur(FISCAL.franchiseTvaMajore)}, la TVA est due dès le dépassement. Passe en « assujetti à la TVA » dans Mes hypothèses.`, banquier: `Le chiffre d’affaires prévu en année ${anneeMax} (${eur(caMax)}) dépasse le seuil majoré de la franchise de TVA (${eur(FISCAL.franchiseTvaMajore)}) : l’entreprise deviendra redevable de la TVA.` });
    } else if (caMax > FISCAL.franchiseTvaBase) {
      a.push({ code: 'franchise-tva', gravite: 'attention', titre: `Seuil de franchise de TVA dépassé en année ${anneeMax}`, detail: `${eur(caMax)} de ventes prévues, au-dessus de ${eur(FISCAL.franchiseTvaBase)} : la franchise ne tient que si l’année précédente est restée sous ce seuil. Vérifie avec ton expert-comptable.`, banquier: `Le chiffre d’affaires prévu en année ${anneeMax} (${eur(caMax)}) dépasse le seuil de base de la franchise de TVA (${eur(FISCAL.franchiseTvaBase)}).` });
    }
  }

  // Trésorerie année 1, solde de départ compris
  const bas = tresoreriePlusBasse(r);
  const chargesMensuelles = (a1.chargesExternes + a1.personnel + a1.prelevements) / 12;
  if (bas.montant < 0) {
    a.push({ code: 'tresorerie', gravite: 'bloquant', titre: `Trésorerie négative ${bas.moment}`, detail: `Il manque ${eur(-bas.montant)}. Le banquier refusera en l’état : prévois plus d’apport, un découvert autorisé ou moins de charges l’hiver. Le coach peut t’aider à passer ces mois.`, banquier: `La trésorerie prévisionnelle devient négative ${bas.moment} (${eur(bas.montant)}).` });
  } else if (bas.montant < chargesMensuelles) {
    a.push({ code: 'tresorerie', gravite: 'attention', titre: `Trésorerie tendue ${bas.moment}`, detail: `Il reste ${eur(bas.montant)} au plus bas, moins d’un mois de charges. Une panne ou un mauvais mois et ça passe dans le rouge.`, banquier: `La trésorerie au plus bas est de ${eur(bas.montant)} ${bas.moment}, soit moins d’un mois de charges.` });
  } else {
    a.push({ code: 'tresorerie', gravite: 'ok', titre: 'Trésorerie positive toute l’année', detail: `Au plus bas ${eur(bas.montant)} ${bas.moment}, mensualités comprises.`, banquier: `Trésorerie positive sur toute l’année 1, au plus bas ${eur(bas.montant)} ${bas.moment}.` });
  }

  // Trésorerie des années 2 et 3
  for (const annee of [2, 3] as const) {
    const mois = r.mois.slice((annee - 1) * 12, annee * 12);
    const pire = mois.reduce((x, m) => (m.tresorerieFin < x.tresorerieFin ? m : x), mois[0]);
    if (pire && pire.tresorerieFin < 0) {
      a.push({ code: `tresorerie-${annee}`, gravite: 'bloquant', titre: `Trésorerie négative en année ${annee}`, detail: `Il manque ${eur(-pire.tresorerieFin)} au plus bas, fin ${MOIS_LONGS[pire.calendaire]} de l’année ${annee} : l’activité ne dégage pas assez pour tes charges, ta rémunération et tes remboursements. Revois les charges, le prix ou le financement.`, banquier: `La trésorerie prévisionnelle devient négative en année ${annee} (${eur(pire.tresorerieFin)} au plus bas, fin ${MOIS_LONGS[pire.calendaire]}).` });
      break;
    }
  }

  // Loyer
  const loyer = projet.pointsDeVente.filter((p) => p.actif).reduce((s, p) => s + (p.emplacement.fixeMensuel ?? 0) * 12, 0);
  if (loyer > 0 && a1.ca > 0) {
    const l = loyer / a1.ca;
    a.push(l > SEUILS.loyerSurCAMax
      ? { code: 'loyer', gravite: 'attention', titre: `Loyer à ${pct(l)} du CA`, detail: 'Au-delà de 10 à 12 %, le loyer pèse lourd sur un glacier.', banquier: `Le loyer représente ${pct(l)} du chiffre d’affaires de l’année 1, au-dessus des 10 à 12 % habituels.` }
      : { code: 'loyer', gravite: 'ok', titre: `Loyer à ${pct(l)} du CA`, detail: 'Dans la fourchette du métier.', banquier: `Loyer à ${pct(l)} du chiffre d’affaires.` });
  }

  if (a1.ca > 0) {
    // Masse salariale : salariés et dirigeant (rémunération ou prélèvements, cotisations comprises).
    const ms = (a1.salaries + a1.remunerationDirigeant + a1.cotisationsDirigeant + a1.prelevements) / a1.ca;
    if (a1.salaries <= 0) {
      a.push(a1.ca > 50_000
        ? { code: 'masse-salariale', gravite: 'attention', titre: 'Aucun salarié prévu', detail: `Seul pour ${eur(a1.ca)} de ventes : impossible de tenir 7 jours sur 7 en été, les pics et tes jours de repos. Prévois au moins un saisonnier en juillet et août.`, banquier: `Aucun salarié n’est prévu pour ${eur(a1.ca)} de chiffre d’affaires : l’activité repose sur le seul dirigeant.` }
        : { code: 'masse-salariale', gravite: 'ok', titre: 'Pas de salarié prévu', detail: 'Activité tenue seul : prévois qui te remplace en cas de maladie.', banquier: 'Activité exercée par le dirigeant seul, sans salarié.' });
    } else if (ms > SEUILS.masseSalarialeSurCAMax) {
      a.push({ code: 'masse-salariale', gravite: 'attention', titre: `Masse salariale à ${pct(ms)} du CA`, detail: 'Trop élevée : revois les plannings des saisonniers ou ta rémunération de départ.', banquier: `Les frais de personnel, dirigeant compris, représentent ${pct(ms)} du chiffre d’affaires de l’année 1.` });
    } else if (ms > SEUILS.masseSalarialeAttention) {
      a.push({ code: 'masse-salariale', gravite: 'attention', titre: `Masse salariale à ${pct(ms)} du CA`, detail: 'Un peu haute pour un glacier (repère : 25 à 35 %, dirigeant compris). Vérifie les heures des saisonniers hors juillet et août.', banquier: `Les frais de personnel, dirigeant compris, représentent ${pct(ms)} du chiffre d’affaires, dans le haut de la fourchette habituelle.` });
    } else {
      a.push({ code: 'masse-salariale', gravite: 'ok', titre: `Masse salariale à ${pct(ms)} du CA`, detail: 'Dans les repères du métier, dirigeant compris.', banquier: `Frais de personnel, dirigeant compris, à ${pct(ms)} du chiffre d’affaires.` });
    }

    const mb = a1.margeBrute / a1.ca;
    if (mb < SEUILS.margeBruteMin) {
      a.push({ code: 'marge', gravite: 'attention', titre: `Marge brute de ${pct(mb)}`, detail: 'Faible pour de la glace : vérifie tes prix de vente et ton coût matière.', banquier: `Taux de marge brute de ${pct(mb)}, inférieur aux niveaux habituels du métier.` });
    }

    // Seuil de rentabilité : marge de sécurité
    const ps = r.seuil.caSeuil / a1.ca;
    if (!Number.isFinite(ps) || ps > 1) {
      a.push({ code: 'seuil', gravite: 'bloquant', titre: 'Seuil de rentabilité non atteint', detail: `Il faudrait ${Number.isFinite(ps) ? eur(r.seuil.caSeuil) : 'plus de ventes que possible'} pour couvrir toutes les charges${r.fiscal.regime !== 'is' ? ' et ce que tu prélèves pour vivre' : ''}${r.fiscal.regime !== 'is' && a1.resultatNet >= 0 ? ` : l’activité est bénéficiaire (${eur(a1.resultatNet)}), mais pas assez pour te verser ce que tu as prévu.` : ' : l’activité perd de l’argent en année 1.'}`, banquier: `Le chiffre d’affaires prévu en année 1 ne couvre pas l’ensemble des charges${r.fiscal.regime !== 'is' ? ' et des prélèvements du dirigeant' : ''}.` });
    } else if (ps > SEUILS.pointMortAttention) {
      a.push({ code: 'seuil', gravite: 'attention', titre: `Point mort à ${pct(ps)} du CA prévu`, detail: `Il ne reste que ${pct(1 - ps)} de marge de sécurité : une baisse de ventes de cette taille et tu perds de l’argent. Le banquier testera un scénario prudent.`, banquier: `Le point mort est atteint à ${pct(ps)} du chiffre d’affaires prévu, soit une marge de sécurité de ${pct(1 - ps)}.` });
    }
  }

  a.push(...controlePanier(projet));

  // Remboursement : ce qui reste après les prélèvements du dirigeant (micro, EI).
  const annuites = a1.annuitesEmprunts;
  if (annuites > 0) {
    const couv = a1.cafDisponible / annuites;
    const t = couv.toFixed(1).replace('.', ',');
    const quoi = r.fiscal.regime === 'is' ? 'La capacité d’autofinancement' : 'La capacité d’autofinancement, après prélèvements du dirigeant,';
    a.push(couv < 1
      ? { code: 'remboursement', gravite: 'bloquant', titre: 'La CAF ne couvre pas les annuités', detail: `${quoi} couvre ${t} fois les annuités d’emprunt : l’activité ne rembourse pas ses prêts.`, banquier: `${quoi} couvre ${t} fois les annuités d’emprunt de l’année 1 (${eur(a1.cafDisponible)} pour ${eur(annuites)}).` }
      : couv < SEUILS.couvertureAnnuitesMin
        ? { code: 'remboursement', gravite: 'attention', titre: 'Capacité de remboursement juste', detail: `${quoi} couvre ${t} fois les annuités. Les banques aiment avoir de la marge.`, banquier: `${quoi} couvre ${t} fois les annuités d’emprunt de l’année 1.` }
        : { code: 'remboursement', gravite: 'ok', titre: 'Capacité de remboursement', detail: `${quoi} couvre ${t} fois les annuités d’emprunt.`, banquier: `${quoi} couvre ${t} fois les annuités d’emprunt.` });
  }

  for (const p of r.prets) {
    if (p.dureeMois > SEUILS.dureeMaxPretMateriel) {
      a.push({ code: `duree:${p.libelle}`, gravite: 'attention', titre: `${p.libelle} sur ${Math.round(p.dureeMois / 12)} ans`, detail: 'Pour du matériel, les banques prêtent en général sur 2 à 7 ans.', banquier: `${p.libelle} prévu sur ${Math.round(p.dureeMois / 12)} ans.` });
    }
  }

  if (a1.resultatNet < 0) {
    a.push({ code: 'resultat', gravite: 'attention', titre: 'Résultat net négatif en année 1', detail: 'Acceptable au démarrage si la trésorerie tient et que l’année 2 redevient positive.', banquier: `Résultat négatif en année 1 (${eur(a1.resultatNet)}).` });
  }
  const a3 = r.annees[2];
  if (a3 && a3.resultatNet < 0) {
    a.push({ code: 'resultat-3', gravite: 'bloquant', titre: 'Résultat encore négatif en année 3', detail: `${eur(a3.resultatNet)} en année 3 : l’activité ne devient pas rentable. Revois le chiffre d’affaires, les charges ou l’investissement.`, banquier: `Le résultat reste négatif en année 3 (${eur(a3.resultatNet)}).` });
  }

  return [...a, ...controleMateriel(projet)];
}

export function pretPourLaBanque(alertes: Alerte[]): boolean {
  return !alertes.some((x) => x.gravite === 'bloquant');
}

/** Titre du tableau de bord : négatif dès que le projet ne rembourse pas, ne devient pas rentable ou manque de trésorerie. */
export function verdict(r: ResultatPrevisionnel, alertes: Alerte[]): { titre: string; ton: 'ok' | 'attention' | 'negatif' } {
  const a1 = r.annees[0];
  const a3 = r.annees[2];
  if (a1.annuitesEmprunts > 0 && a1.cafDisponible < a1.annuitesEmprunts) return { titre: 'Ton projet ne rembourse pas son prêt', ton: 'negatif' };
  if (a3 && a3.resultatNet < 0) return { titre: 'Ton projet n’est pas rentable en année 3', ton: 'negatif' };
  if (tresoreriePlusBasse(r).montant < 0) return { titre: 'Ta trésorerie ne passe pas l’hiver', ton: 'negatif' };
  const negative = r.mois.find((m) => m.tresorerieFin < 0);
  if (negative) return { titre: `Ta trésorerie devient négative en année ${negative.annee}`, ton: 'negatif' };
  if (alertes.some((a) => a.gravite === 'bloquant')) return { titre: 'Ton projet n’est pas encore finançable : des points bloquants à corriger', ton: 'negatif' };
  if (alertes.some((a) => a.gravite === 'attention')) return { titre: 'Ton projet tient, avec des points à surveiller', ton: 'attention' };
  return { titre: 'Ton projet tient la route', ton: 'ok' };
}
