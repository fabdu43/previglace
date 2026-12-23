import { describe, expect, it } from 'vitest';
import { calculer } from '@/engine';
import { lancerDiagnostic, projetDepuisReponses, REPONSES_PAR_DEFAUT } from './diagnostic';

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

  it('repère les pièges classiques : machine d’occasion sans SAV, apport faible', () => {
    const d = lancerDiagnostic({ ...REPONSES_PAR_DEFAUT, machineEtat: 'occasion', machinePrix: 1_000, machineSavConnu: false, apport: 5_000 });
    const codes = d.problemes.map((a) => a.code);
    expect(codes).toContain('sav:italienne');
    expect(codes).toContain('prix-bas:italienne');
    expect(codes).toContain('apport');
    expect(d.problemes[0].gravite).toBe('bloquant');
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
