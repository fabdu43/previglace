import { describe, expect, it } from 'vitest';
import { basculerAction, calculer, controleCapacite, controlesBanquier, diagnostic, echeancier, periodeLaPlusDifficile, planFinancement, projetExemple, versExercice } from './index';
import type { Projet } from './types';

const proche = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThan(tol);

/** Projet minimal : une boutique, chiffres ronds, faciles à vérifier à la main. */
function projetSimple(over: Partial<Projet> = {}): Projet {
  return {
    nom: 'Test',
    porteur: 'Test',
    ville: 'Test',
    moisDebut: 1,
    scenario: 'realiste',
    etePourri: false,
    tauxMatiere: 0.3,
    pointsDeVente: [
      {
        id: 'b',
        type: 'boutique',
        nom: 'Boutique',
        actif: true,
        joursPresence: Array(12).fill(20),
        ca: { kind: 'parJour', caParJourTTC: 110 },
        emplacement: { fixeMensuel: 500 },
        tauxTva: 0.1,
      },
    ],
    investissements: [{ id: 'm', libelle: 'Machine', montant: 12_000, dureeAmortAns: 5 }],
    autresBesoins: [{ libelle: 'Tréso', montant: 3_000, nature: 'tresorerie-demarrage' }],
    financement: { apport: 5_000, subventions: 0, prets: [{ libelle: 'Prêt', montant: null, tauxAnnuel: 0, dureeMois: 50 }] },
    chargesFixes: [],
    personnel: { coutMensuelEtp: 0, etp: Array(12).fill(0), remunerationDirigeant: 0 },
    croissance: [0, 0],
    inflationCharges: 0,
    actionsCoach: [],
    fiscal: { statut: 'sas', tva: 'assujetti' },
    ...over,
  };
}

describe('échéancier', () => {
  it('taux zéro : capital constant', () => {
    const e = echeancier(12_000, 0, 12);
    proche(e.mensualite, 1_000);
    proche(e.lignes[11].restantDu, 0);
    expect(e.lignes[12].capital).toBe(0);
  });
  it('mensualité classique 4,1 % sur 84 mois', () => {
    const e = echeancier(100_000, 0.041, 84);
    proche(e.mensualite, 1_371.5, 0.5);
    const capital = e.lignes.slice(0, 36).reduce((s, l) => s + l.capital, 0);
    proche(e.lignes[35].restantDu, 100_000 - capital);
  });
  it('différé : seuls les intérêts sont payés', () => {
    const e = echeancier(10_000, 0.06, 24, 6);
    proche(e.lignes[0].interet, 50);
    expect(e.lignes[5].capital).toBe(0);
    expect(e.lignes[6].capital).toBeGreaterThan(0);
  });
});

describe('plan de financement', () => {
  it('le prêt automatique boucle le plan', () => {
    const { plan } = planFinancement(projetSimple());
    // 12 000 HT de machine + 2 400 de TVA à avancer + 3 000 de trésorerie
    expect(plan.totalBesoins).toBe(17_400);
    expect(plan.tvaAvancee).toBe(2_400);
    expect(plan.pretCalcule).toBe(12_400);
    expect(plan.totalRessources).toBe(plan.totalBesoins);
    expect(plan.tresorerieInitiale).toBe(3_000);
  });
  it('l’apport en nature réduit le prêt sans faire entrer de trésorerie', () => {
    const p = projetSimple({ investissements: [{ id: 'm', libelle: 'Machine', montant: 12_000, dureeAmortAns: 5 }, { id: 'v', libelle: 'Véhicule', montant: 4_000, dureeAmortAns: 4, enNature: true }] });
    const { plan } = planFinancement(p);
    expect(plan.pretCalcule).toBe(12_400);
    expect(plan.tresorerieInitiale).toBe(3_000);
  });
});

describe('prévisionnel', () => {
  it('CA, marge et trésorerie calculés à la main', () => {
    const r = calculer(projetSimple());
    // 20 jours × 110 TTC / 1,1 = 2 000 HT par mois
    proche(r.mois[0].ca, 2_000);
    proche(r.annees[0].ca, 24_000);
    proche(r.annees[0].matiere, 7_200);
    // charges : loyer 500 × 12 = 6 000 ; amort 2 400 ; intérêts 0
    proche(r.annees[0].ebe, 24_000 - 7_200 - 6_000);
    proche(r.annees[0].resultatAvantImpot, 10_800 - 2_400);
    proche(r.annees[0].impot, 8_400 * 0.15);
    // flux HT du mois : 2000 − 600 − 500 − 248 (capital : 12 400 / 50) = 652
    // TVA : + 200 collectée − 33 sur la matière (5,5 %) − 100 sur le loyer (20 %) = + 67, versée le mois suivant
    proche(r.mois[0].tvaCollectee, 200);
    proche(r.mois[0].tvaDeductible, 133);
    proche(r.mois[0].flux, 652 + 67);
    proche(r.mois[1].flux, 652 + 67 - 67);
    // la TVA avancée sur la machine revient au 4e mois
    proche(r.mois[3].tvaRemboursee, 2_400);
    proche(r.mois[11].tresorerieFin, 3_000 + 12 * 652 + 67 + 2_400);
    // IS de l'année 1 payé au 4e mois de l'année 2
    proche(r.mois[15].isPaye, 1_260);
  });

  it('le bilan est équilibré chaque année (exemple complet)', () => {
    const p = projetExemple();
    for (const variante of [p, { ...p, scenario: 'prudent' as const }, { ...p, etePourri: true }, { ...p, actionsCoach: ['gaufres', 'buches'] }]) {
      for (const b of calculer(variante).bilans) proche(b.totalActif, b.totalPassif, 0.5);
    }
  });

  it('la trésorerie suit la somme des flux', () => {
    const r = calculer(projetExemple());
    const total = r.mois.reduce((s, m) => s + m.flux, r.plan.tresorerieInitiale);
    proche(r.mois[35].tresorerieFin, total);
  });

  it('les scénarios sont ordonnés', () => {
    const p = projetExemple();
    const ca = (s: Projet['scenario']) => calculer({ ...p, scenario: s }).annees[0].ca;
    expect(ca('prudent')).toBeLessThan(ca('realiste'));
    expect(ca('realiste')).toBeLessThan(ca('optimiste'));
  });

  it('l’été pourri baisse uniquement juin à août de l’année 1', () => {
    const p = projetExemple();
    const a = calculer(p), b = calculer({ ...p, etePourri: true });
    const juillet = a.mois.findIndex((m) => m.calendaire === 6);
    proche(b.mois[juillet].ca, a.mois[juillet].ca * 0.7);
    proche(b.mois[0].ca, a.mois[0].ca);
    proche(b.annees[1].ca, a.annees[1].ca);
  });

  it('redevance des stands : payée seulement les jours de présence', () => {
    const r = calculer(projetExemple());
    // mars (index 0) : aucun jour de stand ni de marché → emplacement = loyer seul
    proche(r.mois[0].emplacement, 1_600);
  });

  it('le seuil de rentabilité est cohérent avec le résultat', () => {
    const r = calculer(projetSimple());
    // CA seuil × taux de MCV = charges fixes
    proche(r.seuil.caSeuil * r.seuil.tauxMargeSurCoutsVariables, r.annees[0].ca * 0.7 - r.annees[0].resultatAvantImpot, 0.5);
  });
});

describe('conversion de mois', () => {
  it('exercice de mars : janvier calendaire arrive en 11e position', () => {
    const cal = Array.from({ length: 12 }, (_, i) => i);
    expect(versExercice(cal, 3)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1]);
  });
});

describe('contrôle du matériel', () => {
  it('machine d’occasion à 1 000 € : prix, révision, SAV et capacité signalés', () => {
    const alertes = controlesBanquier(projetExemple(), calculer(projetExemple()));
    const codes = alertes.map((a) => a.code);
    expect(codes).toContain('prix-bas:italienne');
    expect(codes).toContain('revision:italienne');
    expect(codes).toContain('sav:italienne');
    expect(controleCapacite(projetExemple())?.capaciteParHeure).toBe(120);
  });
  it('sans SAV, une provision de dépannage est ajoutée aux charges', () => {
    const r = calculer(projetExemple());
    expect(r.chargesMateriel.some((c) => c.libelle.startsWith('Provision dépannage'))).toBe(true);
  });
  it('avec un contrat d’entretien, le contrat remplace la provision', () => {
    const p = projetExemple();
    p.investissements = p.investissements.map((i) => (i.id === 'italienne' ? { ...i, montant: 11_500, equipement: { type: 'machine-italienne', etat: 'neuf', capaciteParHeure: 240, sav: 'identifie', contratEntretienAnnuel: 900 } } : i));
    const r = calculer(p);
    expect(r.chargesMateriel).toEqual([{ libelle: 'Contrat d’entretien : Machine à glace italienne', montant: 900 }]);
    expect(controlesBanquier(p, r).some((a) => a.code.endsWith(':italienne'))).toBe(false);
  });
});

describe('contrôles banquier', () => {
  it('apport nul bloquant', () => {
    const p = projetSimple({ financement: { apport: 0, subventions: 0, prets: [{ libelle: 'Prêt', montant: null, tauxAnnuel: 0.04, dureeMois: 60 }] } });
    const a = controlesBanquier(p, calculer(p));
    expect(a.find((x) => x.code === 'apport')?.gravite).toBe('bloquant');
  });
  it('trésorerie négative bloquante', () => {
    const p = projetSimple({ personnel: { coutMensuelEtp: 0, etp: Array(12).fill(0), remunerationDirigeant: 3_000 } });
    const a = controlesBanquier(p, calculer(p));
    expect(a.find((x) => x.code === 'tresorerie')?.gravite).toBe('bloquant');
  });
});

describe('coach', () => {
  it('trouve la période où la trésorerie baisse', () => {
    const p = periodeLaPlusDifficile([100, -50, -80, 20, -10], [0, 1, 2, 3, 4]);
    expect(p).toMatchObject({ debut: 1, fin: 2, perte: -130 });
  });
  it('l’exemple a un hiver difficile et les actions améliorent la fin d’année', () => {
    const p = projetExemple();
    const d = diagnostic(p);
    expect(d.periode).not.toBeNull();
    expect(d.propositions[0].gainSurPeriode).toBeGreaterThan(0);
    const avec = basculerAction(p, d.propositions[0].action.id);
    const d2 = diagnostic(avec);
    expect(d2.tresorerieFinAvecActions).toBeGreaterThan(d2.tresorerieFinSansActions);
    // l'investissement de l'action est ajouté et le prêt recalculé
    expect(calculer(avec).plan.totalBesoins).toBeGreaterThanOrEqual(calculer(p).plan.totalBesoins);
  });
});

describe('statut juridique et TVA', () => {
  const statuts = ['micro', 'ei', 'sarl', 'sas', 'nsp'] as const;

  it('le bilan est équilibré pour chaque statut et chaque régime de TVA', () => {
    const p = projetExemple();
    for (const statut of statuts) for (const tva of ['assujetti', 'franchise'] as const) for (const etePourri of [false, true]) {
      for (const b of calculer({ ...p, etePourri, fiscal: { statut, tva } }).bilans) proche(b.totalActif, b.totalPassif, 0.5);
    }
    for (const b of calculer({ ...p, fiscal: { statut: 'ei', optionIS: true } }).bilans) proche(b.totalActif, b.totalPassif, 0.5);
  });

  it('micro-entreprise : pas d’impôt sur les sociétés, cotisations sur le CA, prélèvements hors charges', () => {
    const p = { ...projetExemple(), fiscal: { statut: 'micro' as const } };
    const r = calculer(p);
    expect(r.fiscal.regime).toBe('micro');
    expect(r.fiscal.tva).toBe('franchise');
    for (const a of r.annees) {
      expect(a.impot).toBe(0);
      proche(a.cotisationsDirigeant, a.ca * 0.124, 1);
      expect(a.remunerationDirigeant).toBe(0);
      expect(a.prelevements).toBeGreaterThan(0);
      proche(a.cafDisponible, a.caf - a.prelevements);
    }
  });

  it('passer de micro-entreprise à SASU change les chiffres', () => {
    const p = projetExemple();
    const micro = calculer({ ...p, fiscal: { statut: 'micro', tva: 'franchise' } });
    const sasu = calculer({ ...p, fiscal: { statut: 'sas', tva: 'assujetti' } });
    expect(sasu.annees.some((a) => a.impot > 0)).toBe(true);
    expect(micro.annees[0].resultatNet).not.toBeCloseTo(sasu.annees[0].resultatNet, 0);
    expect(micro.plan.pretCalcule).not.toBeCloseTo(sasu.plan.pretCalcule, 0);
  });

  it('entreprise individuelle à l’IR : cotisations calculées sur le revenu, pas d’IS', () => {
    const r = calculer({ ...projetExemple(), fiscal: { statut: 'ei' } });
    expect(r.fiscal.regime).toBe('ir');
    expect(r.annees.every((a) => a.impot === 0)).toBe(true);
    const a = r.annees[1];
    if (a.resultatAvantImpot + a.cotisationsDirigeant > 0) proche(a.cotisationsDirigeant / (a.resultatAvantImpot), 0.42, 0.01);
  });

  it('franchise de TVA : chiffre d’affaires TTC, pas de TVA, investissements TVA comprise', () => {
    const r = calculer(projetSimple({ fiscal: { statut: 'micro', tva: 'franchise' } }));
    proche(r.mois[0].ca, 2_200);
    expect(r.mois.every((m) => m.tvaCollectee === 0 && m.tvaVersee === 0)).toBe(true);
    expect(r.plan.tvaAvancee).toBe(0);
    proche(r.plan.totalBesoins, 14_400 + 3_000);
  });

  it('assujetti : la TVA avancée sur les investissements est dans le besoin de départ', () => {
    const r = calculer(projetSimple());
    expect(r.plan.emplois.some((e) => e.libelle.startsWith('TVA à avancer'))).toBe(true);
  });
});
