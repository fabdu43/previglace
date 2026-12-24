import { describe, expect, it } from 'vitest';
import { REPONSES_PAR_DEFAUT } from './diagnostic';
import { QUESTIONS } from './entretien';
import { LISTES } from './listes';

describe('listes déroulantes', () => {
  it('contiennent les valeurs par défaut et des petits montants', () => {
    for (const [k, l] of Object.entries(LISTES)) {
      expect(l, k).toContain(REPONSES_PAR_DEFAUT[k as keyof typeof REPONSES_PAR_DEFAUT]);
      expect([...l].sort((a, b) => a - b), k).toEqual(l);
    }
    expect(LISTES.loyer).toContain(350);
    expect(LISTES.loyer).toContain(400);
    expect(LISTES.travaux).toContain(5_000);
  });
  it('restent dans les limites des questions de l’entretien', () => {
    for (const q of QUESTIONS) {
      if (q.type !== 'nombre' || !(q.id in LISTES)) continue;
      for (const v of LISTES[q.id as keyof typeof LISTES]) expect(v >= q.min && v <= q.max, `${q.id} ${v}`).toBe(true);
    }
  });
});
