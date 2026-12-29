import { describe, expect, it } from 'vitest';
import { projetExemple, type Projet } from '@/engine';
import { avancement, prochaineQuestion, questionParId, repondre, revenirA, valeurParDefaut } from '../entretien';
import { appliquerComplements, type Complements } from './complements';

/** Test 3 du 29/12 : après l'interview, les réponses du questionnaire n'avaient aucun effet. */
function apresInterview(): Projet {
  let p = repondre(projetExemple(), questionParId('loyer')!, 400);
  const c: Complements = {
    clientsParMoisBoutique: [0, 0, 0, 20, 40, 60, 90, 100, 40, 10, 0, 0],
    etpParMois: [0, 0, 0, 0, 0, 0.5, 1, 1, 0, 0, 0, 0],
    remunerationDirigeant: 1_200,
    besoins: [{ nature: 'depot-garantie', montant: 800, libelle: 'Dépôt de garantie' }],
    emplacements: { boutique: { fixeMensuel: 400, parJour: 0, pctCA: 0 } },
  };
  p = { ...appliquerComplements(p, c), interview: { messages: [], notes: {}, blocs: {}, questions: [], complements: c as Record<string, unknown> } };
  return p;
}

describe('Questionnaire après l’interview', () => {
  it('3 saisonniers remplace le 1 de l’interview', () => {
    const p = repondre(apresInterview(), questionParId('saisonniersEte')!, 3);
    expect(Math.max(...p.personnel.etp)).toBe(3);
  });
  it('2 000 € de rémunération remplace 1 200 €', () => {
    expect(repondre(apresInterview(), questionParId('remuneration')!, 2_000).personnel.remunerationDirigeant).toBe(2_000);
  });
  it('200 clients en août remplace 100', () => {
    const clientsAout = (p: Projet) => { const b = p.pointsDeVente.find((x) => x.id === 'boutique')!; return b.ca.kind === 'frequentation' ? Math.max(...b.ca.clientsParJour) : -1; };
    const sansInterview = repondre(repondre(projetExemple(), questionParId('loyer')!, 400), questionParId('clientsJourEte')!, 200);
    expect(clientsAout(apresInterview())).toBe(100);
    expect(clientsAout(repondre(apresInterview(), questionParId('clientsJourEte')!, 200))).toBe(clientsAout(sansInterview));
  });
  it('loyer à 600 € : le dépôt de garantie suit (plus 800 €)', () => {
    const p = repondre(apresInterview(), questionParId('loyer')!, 600);
    const depot = p.autresBesoins.find((x) => x.nature === 'depot-garantie');
    expect(depot?.montant).not.toBe(800);
    const b = p.pointsDeVente.find((x) => x.id === 'boutique')!;
    expect(b.emplacement?.fixeMensuel).toBe(600);
    expect(depot?.montant).toBe(1_200);
  });
  it('les questions déjà réglées en interview ne sont pas reposées, mais restent modifiables', () => {
    const p = apresInterview();
    const ids: string[] = [];
    let x = p;
    for (let i = 0; i < 60; i++) { const q = prochaineQuestion(x); if (!q) break; ids.push(q.id); x = repondre(x, q, q.type === 'texte' ? 'test' : valeurParDefaut(q)); }
    expect(ids).not.toContain('saisonniersEte');
    expect(ids).not.toContain('remuneration');
    expect(avancement(p).faites).toBeGreaterThanOrEqual(3);
    expect(prochaineQuestion(revenirA(p, 'saisonniersEte'))?.id).toBe('saisonniersEte');
  });
});
