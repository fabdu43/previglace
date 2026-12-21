/**
 * Contrôles « regard du banquier » : ce que la banque va vérifier, signalé avant l'export.
 */
import type { ResultatPrevisionnel } from './calcul';
import { controleMateriel } from './materiel';
import { MOIS_LONGS, SEUILS } from './references';
import type { Alerte, Projet } from './types';

const pct = (v: number) => `${Math.round(v * 100)} %`;
const eur = (v: number) => `${Math.round(v).toLocaleString('fr-FR')} €`;

export function controlesBanquier(projet: Projet, r: ResultatPrevisionnel): Alerte[] {
  const a: Alerte[] = [];
  const besoin = r.plan.totalBesoins;
  const a1 = r.annees[0];

  // Apport
  const partApport = besoin > 0 ? projet.financement.apport / besoin : 1;
  if (projet.financement.apport <= 0) {
    a.push({ code: 'apport', gravite: 'bloquant', titre: 'Aucun apport personnel', detail: 'Un apport nul est jugé rédhibitoire par les banques. Vise autour de 30 % du besoin total.' });
  } else if (partApport < SEUILS.apportMini) {
    a.push({ code: 'apport', gravite: 'bloquant', titre: `Apport de ${pct(partApport)} seulement`, detail: 'Les banques attendent autour de 30 % du besoin total. Cherche un prêt d’honneur ou réduis l’investissement.' });
  } else if (partApport < SEUILS.apportCible - 0.05) {
    a.push({ code: 'apport', gravite: 'attention', titre: `Apport de ${pct(partApport)}`, detail: 'Un peu en dessous des 30 % attendus. Un prêt d’honneur peut renforcer tes fonds propres.' });
  } else {
    a.push({ code: 'apport', gravite: 'ok', titre: `Apport de ${pct(partApport)}`, detail: 'Proche ou au-dessus des 30 % attendus par les banques.' });
  }

  // Endettement
  const emprunts = r.prets.reduce((s, p) => s + p.montant, 0);
  const endettement = besoin > 0 ? emprunts / besoin : 0;
  if (endettement > SEUILS.endettementMax) {
    a.push({ code: 'endettement', gravite: 'attention', titre: `Emprunts à ${pct(endettement)} du besoin`, detail: 'Au-delà de 70 % d’endettement, le dossier devient difficile à faire accepter.' });
  }

  // Trésorerie année 1
  const tres = r.mois.slice(0, 12).map((m) => m.tresorerieFin);
  const min = Math.min(...tres);
  const iMin = tres.indexOf(min);
  const moisMin = MOIS_LONGS[r.mois[iMin].calendaire];
  const chargesMensuelles = (a1.chargesExternes + a1.personnel) / 12;
  if (min < 0) {
    a.push({ code: 'tresorerie', gravite: 'bloquant', titre: `Trésorerie négative en ${moisMin}`, detail: `Il manque ${eur(-min)}. Le banquier refusera en l’état : prévois plus d’apport, un découvert autorisé ou moins de charges l’hiver. Le coach peut t’aider à passer ces mois.` });
  } else if (min < chargesMensuelles) {
    a.push({ code: 'tresorerie', gravite: 'attention', titre: `Trésorerie tendue en ${moisMin}`, detail: `Il reste ${eur(min)} au plus bas, moins d’un mois de charges. Une panne ou un mauvais mois et ça passe dans le rouge.` });
  } else {
    a.push({ code: 'tresorerie', gravite: 'ok', titre: 'Trésorerie positive toute l’année', detail: `Au plus bas ${eur(min)} en ${moisMin}, mensualités comprises.` });
  }

  // Loyer
  const loyer = projet.pointsDeVente.filter((p) => p.actif).reduce((s, p) => s + (p.emplacement.fixeMensuel ?? 0) * 12, 0);
  if (loyer > 0 && a1.ca > 0) {
    const l = loyer / a1.ca;
    a.push(l > SEUILS.loyerSurCAMax
      ? { code: 'loyer', gravite: 'attention', titre: `Loyer à ${pct(l)} du CA`, detail: 'Au-delà de 10 à 12 %, le loyer pèse lourd sur un glacier.' }
      : { code: 'loyer', gravite: 'ok', titre: `Loyer à ${pct(l)} du CA`, detail: 'Dans la fourchette du métier.' });
  }

  // Masse salariale
  if (a1.ca > 0) {
    const ms = a1.personnel / a1.ca;
    a.push(ms > SEUILS.masseSalarialeSurCAMax
      ? { code: 'masse-salariale', gravite: 'attention', titre: `Masse salariale à ${pct(ms)} du CA`, detail: 'Élevée : revois les plannings des saisonniers ou ta rémunération de départ.' }
      : { code: 'masse-salariale', gravite: 'ok', titre: `Masse salariale à ${pct(ms)} du CA`, detail: 'Cohérente pour un glacier qui emploie des saisonniers.' });

    const mb = a1.margeBrute / a1.ca;
    if (mb < SEUILS.margeBruteMin) {
      a.push({ code: 'marge', gravite: 'attention', titre: `Marge brute de ${pct(mb)}`, detail: 'Faible pour de la glace : vérifie tes prix de vente et ton coût matière.' });
    }
  }

  // Remboursement
  const annuites = a1.annuitesEmprunts;
  if (annuites > 0) {
    const couv = a1.caf / annuites;
    const t = couv.toFixed(1).replace('.', ',');
    a.push(couv < 1
      ? { code: 'remboursement', gravite: 'bloquant', titre: 'La CAF ne couvre pas les annuités', detail: `La capacité d’autofinancement couvre ${t} fois les annuités d’emprunt : l’activité ne rembourse pas ses prêts.` }
      : couv < SEUILS.couvertureAnnuitesMin
        ? { code: 'remboursement', gravite: 'attention', titre: 'Capacité de remboursement juste', detail: `La CAF couvre ${t} fois les annuités. Les banques aiment avoir de la marge.` }
        : { code: 'remboursement', gravite: 'ok', titre: 'Capacité de remboursement', detail: `La CAF couvre ${t} fois les annuités d’emprunt.` });
  }

  for (const p of r.prets) {
    if (p.dureeMois > SEUILS.dureeMaxPretMateriel) {
      a.push({ code: `duree:${p.libelle}`, gravite: 'attention', titre: `${p.libelle} sur ${Math.round(p.dureeMois / 12)} ans`, detail: 'Pour du matériel, les banques prêtent en général sur 2 à 7 ans.' });
    }
  }

  if (a1.resultatNet < 0) {
    a.push({ code: 'resultat', gravite: 'attention', titre: 'Résultat net négatif en année 1', detail: 'Acceptable au démarrage si la trésorerie tient et que l’année 2 redevient positive.' });
  }

  return [...a, ...controleMateriel(projet)];
}

export function pretPourLaBanque(alertes: Alerte[]): boolean {
  return !alertes.some((x) => x.gravite === 'bloquant');
}
