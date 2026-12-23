import { describe, expect, it } from 'vitest';
import { euros, mensualite3Fois, montantAPayer, paiement3FoisActif, placesParMois } from './formules';

describe('formules', () => {
  it('prix de base', () => {
    expect(montantAPayer('dossier', null)).toEqual({ montantCentimes: 14_900, deductionCentimes: 0 });
    expect(montantAPayer('accompagnement', null)?.montantCentimes).toBe(99_000);
  });
  it('le Dossier déjà payé est déduit en montant de gamme', () => {
    expect(montantAPayer('coaching', { formule: 'dossier', montantCentimes: 14_900 })).toEqual({ montantCentimes: 24_100, deductionCentimes: 14_900 });
    expect(montantAPayer('accompagnement', { formule: 'coaching', montantCentimes: 39_000 })).toEqual({ montantCentimes: 60_000, deductionCentimes: 39_000 });
  });
  it('un code promo utilisé : on déduit ce qui a vraiment été payé', () => {
    expect(montantAPayer('coaching', { formule: 'dossier', montantCentimes: 10_000 })?.montantCentimes).toBe(29_000);
  });
  it('pas de descente ni de rachat de la même formule', () => {
    expect(montantAPayer('dossier', { formule: 'coaching', montantCentimes: 39_000 })).toBeNull();
    expect(montantAPayer('coaching', { formule: 'coaching', montantCentimes: 39_000 })).toBeNull();
  });
  it('3 fois désactivé par défaut, places par défaut', () => {
    expect(paiement3FoisActif({})).toBe(true);
    expect(paiement3FoisActif({ PAIEMENT_3X: 'non' })).toBe(false);
    expect(placesParMois('dossier', {})).toBeNull();
    expect(placesParMois('coaching', {})).toBe(8);
    expect(placesParMois('accompagnement', { PLACES_ACCOMPAGNEMENT_PAR_MOIS: '2' })).toBe(2);
  });
  it('affichage en euros', () => {
    expect(euros(14_900).replace(/\s/g, ' ')).toBe('149 €');
  });
});

describe('paiement en 3 fois', () => {
  it('jamais plus que le prix affiché', () => {
    expect(mensualite3Fois(14_900)).toBe(4_966);
    expect(mensualite3Fois(39_000)).toBe(13_000);
    for (const t of [14_900, 39_000, 99_000, 60_000, 24_100]) expect(mensualite3Fois(t) * 3).toBeLessThanOrEqual(t);
  });
});
