import { describe, expect, it } from 'vitest';
import { calculer } from '@/engine';
import { type Reponses, lancerDiagnostic, projetDepuisReponses, REPONSES_PAR_DEFAUT } from './diagnostic';

describe('diagnostic gratuit', () => {
  it('les réponses par défaut donnent un projet calculable et équilibré', () => {
    const p = projetDepuisReponses(REPONSES_PAR_DEFAUT);
    const r = calculer(p);
    expect(r.annees[0].ca).toBeGreaterThan(50_000);
    for (const b of r.bilans) expect(Math.abs(b.totalActif - b.totalPassif)).toBeLessThan(1);
    // Ouverture mars-octobre : l'exercice commence en mars, boutique fermée en janvier
    expect(p.moisDebut).toBe(3);
    expect(p.pointsDeVente[0].joursPresence[10]).toBe(0);
  });

  it('repère les pièges classiques : matériel d’occasion bradé sans SAV, apport faible', () => {
    const d = lancerDiagnostic({ ...REPONSES_PAR_DEFAUT, fabrication: 'italienne', materielBudget: 3_000, materielEtat: 'occasion', materielSavConnu: false, apport: 5_000 });
    const codes = d.problemes.map((a) => a.code);
    expect(codes).toContain('sav:plusieurs');
    expect(codes.some((c) => c.startsWith('prix-bas:'))).toBe(true);
    expect(codes).toContain('apport');
    expect(d.problemes[0].gravite).toBe('bloquant');
    // Une seule alerte par nature, même avec plusieurs équipements concernés.
    expect(codes.filter((c) => c.startsWith('sav:'))).toHaveLength(1);
  });

  it('le matériel dépend de ce qu’on fabrique et respecte le budget', () => {
    const libelles = (f: Reponses['fabrication']) => projetDepuisReponses({ ...REPONSES_PAR_DEFAUT, fabrication: f }).investissements.map((i) => i.libelle).join(' | ');
    expect(libelles('bac')).toContain('Turbine');
    expect(libelles('bac')).not.toContain('italienne');
    expect(libelles('italienne')).toContain('italienne');
    expect(libelles('italienne')).not.toContain('Turbine');
    expect(libelles('achetee')).not.toMatch(/Turbine|Pasteurisateur|italienne/);
    const p = projetDepuisReponses({ ...REPONSES_PAR_DEFAUT, fabrication: 'bac', materielBudget: 40_000, travaux: 0 });
    const total = p.investissements.reduce((s, i) => s + i.montant, 0);
    expect(Math.abs(total - 40_000)).toBeLessThan(500);
  });

  it('marchés et stands ajoutent du chiffre', () => {
    const seul = calculer(projetDepuisReponses(REPONSES_PAR_DEFAUT)).annees[0].ca;
    const avec = calculer(projetDepuisReponses({ ...REPONSES_PAR_DEFAUT, marches: true, stands: true })).annees[0].ca;
    expect(avec).toBeGreaterThan(seul);
  });

  it('ouverture à l’année : exercice de janvier, jamais de mois à zéro jour', () => {
    const p = projetDepuisReponses({ ...REPONSES_PAR_DEFAUT, ouverture: 'annee' });
    expect(p.moisDebut).toBe(1);
    expect(p.pointsDeVente[0].joursPresence.every((j) => j > 0)).toBe(true);
  });
});
