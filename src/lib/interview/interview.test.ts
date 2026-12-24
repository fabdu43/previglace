import { describe, expect, it } from 'vitest';
import { calculer, projetExemple, type Projet } from '@/engine';
import { questionParId, repondre } from '@/lib/entretien';
import { executerOutil, lireInterview, memoirePourIA, OUTILS } from './interview';
import { normaliserComplements } from './complements';

const outil = (p: Projet, nom: string, entree: unknown) => executerOutil(p, nom, entree);

describe('interview IA', () => {
  it('enregistre des chiffres précis et renvoie les chiffres du moteur', () => {
    const p0 = projetExemple();
    const { projet, resultat, erreur } = outil(p0, 'enregistrer_chiffres', {
      tauxMatiere: 0.27,
      charges: [{ libelle: 'Assurances', mensuel: 150, saisonnier: false }, { libelle: 'Logiciel de caisse', mensuel: 50, saisonnier: false }],
      prets: [{ libelle: 'Prêt bancaire', montant: null, tauxAnnuel: 0.045, dureeMois: 84, differeMois: 6 }],
    });
    expect(erreur).toBeFalsy();
    expect(projet.tauxMatiere).toBe(0.27);
    expect(projet.chargesFixes.find((c) => c.libelle === 'Assurances')?.mensuel[0]).toBe(150);
    expect(projet.chargesFixes.some((c) => c.libelle === 'Logiciel de caisse')).toBe(true);
    expect(projet.financement.prets).toHaveLength(1);
    expect(projet.financement.prets[0].differeMois).toBe(6);
    expect(resultat).toContain('Année 1');
    expect(() => calculer(projet)).not.toThrow();
  });

  it('refuse les valeurs hors limites ou inconnues', () => {
    const { ok, refus } = normaliserComplements({ tauxMatiere: 0.02, tvaBoutique: 0.2, inconnu: 3, subventions: 5000 });
    expect(ok).toEqual({ subventions: 5000 });
    expect(refus).toEqual(expect.arrayContaining(['tauxMatiere', 'tvaBoutique', 'inconnu']));
    expect(normaliserComplements({ prets: [{ libelle: 'A', montant: null, tauxAnnuel: 0.04, dureeMois: 60 }, { libelle: 'B', montant: null, tauxAnnuel: 0.04, dureeMois: 60 }] }).refus).toContain('prets');
  });

  it('garde les chiffres de l’interview quand une réponse du questionnaire reconstruit le projet', () => {
    let p = outil(projetExemple(), 'enregistrer_chiffres', { tauxMatiere: 0.31, charges: [{ libelle: 'Comptable', mensuel: 210, saisonnier: false }] }).projet;
    p = repondre(p, questionParId('loyer')!, 900);
    expect(p.tauxMatiere).toBe(0.31);
    expect(p.chargesFixes.some((c) => c.libelle === 'Comptable')).toBe(true);
    const r2 = outil(p, 'enregistrer_reponses', { reponses: [{ question: 'apport', valeur: 25000 }, { question: 'zone', valeur: 'nimporte' }] });
    expect(r2.projet.financement.apport).toBe(25000);
    expect(r2.projet.tauxMatiere).toBe(0.31);
    expect(r2.resultat).toContain('Refusé : zone');
  });

  it('suit les questions et la mémoire, sans reposer une question répondue', () => {
    let p = outil(projetExemple(), 'suivre_question', { id: 'loyer', texte: 'Ton loyer ?', bloc: 'charges', statut: 'posee' }).projet;
    p = outil(p, 'suivre_question', { id: 'loyer', texte: 'Ton loyer ?', bloc: 'charges', statut: 'repondue' }).projet;
    p = outil(p, 'suivre_question', { id: 'assurance', texte: 'Ton assurance ?', bloc: 'charges', statut: 'plus-tard' }).projet;
    p = outil(p, 'noter', { bloc: 'charges', note: 'Loyer 900 € charges comprises.' }).projet;
    p = outil(p, 'marquer_bloc', { bloc: 'charges', statut: 'en-cours' }).projet;
    const iv = lireInterview(p);
    expect(iv.questions).toHaveLength(2);
    const m = memoirePourIA(p, 'Fabien Gris');
    expect(m).toContain('Fabien Gris');
    expect(m).toContain('Questions déjà répondues (ne pas reposer) : loyer');
    expect(m).toContain('[plus-tard] assurance');
    expect(m).toContain('Loyer 900 €');
  });

  it('rédige une section du dossier et ouvre l’éditeur de matériel', () => {
    const p = outil(projetExemple(), 'rediger_section', { section: 'porteur', texte: 'Je suis pâtissier depuis 10 ans.' }).projet;
    expect(p.textes?.porteur).toContain('pâtissier');
    expect(outil(p, 'ouvrir_editeur_materiel', {}).widget).toBe('materiel');
    expect(outil(p, 'rediger_section', { section: 'xx', texte: 'a' }).erreur).toBe(true);
  });

  it('déclare des outils au format attendu', () => {
    for (const o of OUTILS) expect(o.input_schema.type).toBe('object');
    expect(new Set(OUTILS.map((o) => o.name)).size).toBe(OUTILS.length);
  });
});

describe('mémoire du coach', () => {
  it('contient le parcours déjà écrit et les textes du business plan, en entier', () => {
    let p = repondre(projetExemple(), questionParId('parcours')!, 'CAP pâtissier confiseur glacier chocolatier en 1985, glace à l’italienne sur événements, je veux ouvrir ma boutique.');
    p = { ...p, textes: { ...p.textes, marche: 'Centre-ville de Brioude, deux glaciers concurrents.' } };
    const m = memoirePourIA(p);
    expect(m).toContain('CAP pâtissier confiseur glacier chocolatier en 1985');
    expect(m).toContain('Centre-ville de Brioude');
  });
});
