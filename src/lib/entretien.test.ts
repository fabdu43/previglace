import { describe, expect, it } from 'vitest';
import { calculer, projetExemple } from '@/engine';
import { REPONSES_PAR_DEFAUT, lancerDiagnostic } from './diagnostic';
import {
  avancement, lireReponses, modifieHorsEntretien, normaliser, prochaineQuestion, projetDiagnosticAvecEntretien,
  questionParId, questionsActives, repondre, revenirA, valeurParDefaut, ENTRETIEN_PAR_DEFAUT, QUESTIONS,
} from './entretien';

const q = (id: string) => questionParId(id)!;

describe('entretien guidé', () => {
  it('commence par le porteur de projet, dans l’ordre des blocs', () => {
    const p = projetExemple();
    expect(prochaineQuestion(p)?.id).toBe('prenom');
    const ordre = ['toi', 'concept', 'marche', 'activite', 'investissement', 'charges', 'financement', 'statut'];
    const blocs = QUESTIONS.map((x) => ordre.indexOf(x.bloc));
    expect([...blocs].sort((a, b) => a - b)).toEqual(blocs);
  });

  it('ne pose que les questions utiles aux modes de vente choisis', () => {
    const ids = (modes: string[]) => questionsActives({ ...ENTRETIEN_PAR_DEFAUT, modes }).map((x) => x.id);
    expect(ids(['marches'])).not.toContain('loyer');
    expect(ids(['marches'])).toContain('marchesParSemaine');
    expect(ids(['boutique'])).toContain('clientsJourEte');
    expect(ids(['boutique'])).toContain('materiel');
  });

  it('matériel : proposé selon l’activité, détaillé machine par machine, reproposé si l’activité change', () => {
    let p = projetExemple();
    p = repondre(p, q('fabrication'), 'bac');
    const propose = valeurParDefaut(q('materiel'), lireReponses(p)) as { cle: string }[];
    expect(propose.map((x) => x.cle)).toContain('turbine');
    p = repondre(p, q('materiel'), [
      { cle: 'machine-italienne', nombre: 3, etat: 'occasion', prixUnitaire: 2_000, sav: false },
      { cle: 'vitrine', nombre: 1, etat: 'neuf', prixUnitaire: 9_000, sav: true },
    ]);
    const machines = p.investissements.filter((i) => i.equipement?.type === 'machine-italienne');
    expect(machines).toHaveLength(3);
    expect(machines.every((m) => m.equipement?.sav === 'inconnu' && m.montant === 2_000)).toBe(true);
    expect(normaliser(q('materiel'), [{ cle: 'fusee', nombre: 1, etat: 'neuf', prixUnitaire: 1, sav: true }])).toBeUndefined();
    p = repondre(p, q('fabrication'), 'achetee');
    expect(lireReponses(p).materiel).toBeUndefined();
    expect(p.entretien?.faites).not.toContain('materiel');
  });

  it('chaque réponse reconstruit le prévisionnel et garde les textes', () => {
    let p = projetExemple();
    p = repondre(p, q('prenom'), 'Paul');
    p = repondre(p, q('parcours'), 'Pâtissier pendant 10 ans.');
    p = repondre(p, q('experience'), 'formation');
    p = repondre(p, q('modes'), ['marches']);
    expect(p.porteur).toBe('Paul');
    expect(p.textes?.porteur).toContain('Pâtissier');
    expect(p.textes?.porteur).toContain('formation');
    expect(p.pointsDeVente.map((x) => x.id)).toEqual(['marches']);
    expect(prochaineQuestion(p)?.id).toBe('nomProjet');
    const apport1 = calculer(p).plan.ressources.find((x) => /apport/i.test(x.libelle))?.montant;
    p = repondre(p, q('apport'), '40 000');
    expect(calculer(p).plan.ressources.find((x) => /apport/i.test(x.libelle))?.montant).not.toBe(apport1);
    expect(lireReponses(p).apport).toBe(40_000);
  });

  it('refuse les valeurs hors limites ou mal formées', () => {
    expect(normaliser(q('panierTTC'), '6,5')).toBe(6.5);
    expect(normaliser(q('panierTTC'), 500)).toBeUndefined();
    expect(normaliser(q('zone'), 'lune')).toBeUndefined();
    expect(normaliser(q('modes'), ['boutique', 'piscine'])).toEqual(['boutique']);
    expect(normaliser(q('prenom'), '  ')).toBeUndefined();
    expect(normaliser(q('nomProjet'), '')).toBe('');
    expect(() => repondre(projetExemple(), q('apport'), -5)).toThrow();
  });

  it('reprend le diagnostic gratuit sans reposer ses questions', () => {
    const p = projetDiagnosticAvecEntretien(lancerDiagnostic(REPONSES_PAR_DEFAUT).projet, REPONSES_PAR_DEFAUT);
    expect(prochaineQuestion(p)?.id).toBe('prenom');
    const { faites, total } = avancement(p);
    expect(faites).toBeGreaterThan(10);
    expect(total).toBeGreaterThan(faites);
    expect(modifieHorsEntretien(p)).toBe(false);
  });

  it('repère une modification faite hors de l’entretien et permet de revenir sur une réponse', () => {
    let p = repondre(projetExemple(), q('prenom'), 'Paul');
    expect(modifieHorsEntretien(p)).toBe(false);
    expect(modifieHorsEntretien({ ...p, tauxMatiere: 0.5 })).toBe(true);
    expect(modifieHorsEntretien({ ...p, textes: { projet: 'autre' } })).toBe(false);
    p = revenirA(p, 'prenom');
    expect(prochaineQuestion(p)?.id).toBe('prenom');
    p = repondre(p, q('prenom'), 'Paul');
    p = repondre(p, q('loyer'), 350);
    p = revenirA(p, 'loyer');
    expect(prochaineQuestion(p)?.id).toBe('loyer');
    p = repondre(p, q('loyer'), 400);
    expect(lireReponses(p).loyer).toBe(400);
    expect(prochaineQuestion(p)?.id).toBe('experience');
  });
});
