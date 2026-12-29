/**
 * Recette du rapport de test du 28/12 : le parcours décrit dans PreviGlace-corrections.md,
 * en micro-entreprise en franchise de TVA puis en SASU assujettie.
 */
import { describe, expect, it } from 'vitest';
import { calculer, controlesBanquier, diagnostic, erreursProjet, verdict, type Projet } from '@/engine';
import { projetDepuisReponses, REPONSES_PAR_DEFAUT } from './diagnostic';
import { changerFiscal, ENTRETIEN_PAR_DEFAUT, lireReponses } from './entretien';
import { sectionsVides, texteSection, SECTIONS_BP } from './dossier';
import { risques } from '@/components/Dossier';

export function projetRecette(): Projet {
  const p = projetDepuisReponses({
    ...REPONSES_PAR_DEFAUT,
    moisOuverture: 4, moisFermeture: 10, panierTTC: 7, loyer: 400, apport: 25_000, remuneration: 1_200, saisonniersEte: 1,
    produits: ['italienne'],
    materiel: [{ cle: 'machine-italienne', nombre: 1, etat: 'occasion', prixUnitaire: 1_500, sav: false }],
  });
  const b = p.pointsDeVente[0];
  b.joursPresence = [25, 25, 25, 25, 25, 25, 25, 0, 0, 0, 0, 0];
  if (b.ca.kind === 'frequentation') b.ca.clientsParJour = [40, 55, 70, 90, 100, 50, 30, 0, 0, 0, 0, 0];
  p.personnel.etp = [0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0];
  return p;
}

const TUTOIEMENT = /\b(tu|ton|ta|tes|toi|te)\b|\bt’|\bt'/i;

describe('recette du 28/12', () => {
  it('reprend les chiffres du rapport avant statut et TVA (CA 71 145 € HT)', () => {
    const r = calculer(projetRecette());
    expect(Math.round(r.annees[0].ca)).toBe(71_145);
    expect(erreursProjet(projetRecette())).toEqual([]);
  });

  it('micro en franchise et SASU assujettie donnent des lignes et des chiffres différents, bilans équilibrés', () => {
    const micro = projetRecette();
    changerFiscal(micro, { statut: 'micro', tva: 'franchise' });
    const sasu = projetRecette();
    changerFiscal(sasu, { statut: 'sas', tva: 'assujetti' });
    const rm = calculer(micro), rs = calculer(sasu);
    expect(rm.fiscal.regime).toBe('micro');
    expect(rm.annees.every((a) => a.impot === 0)).toBe(true);
    expect(rm.annees[0].cotisationsDirigeant).toBeGreaterThan(0);
    expect(rm.plan.tvaAvancee).toBe(0);
    expect(rs.plan.tvaAvancee).toBeGreaterThan(0);
    expect(rm.annees[0].resultatNet).not.toBeCloseTo(rs.annees[0].resultatNet, 0);
    expect(rm.prets.find((x) => x.libelle === 'Prêt bancaire')!.montant).not.toBe(rs.prets.find((x) => x.libelle === 'Prêt bancaire')!.montant);
    for (const scenario of ['prudent', 'realiste', 'optimiste'] as const) {
      for (const etePourri of [false, true]) {
        for (const p of [micro, sasu]) {
          const r = calculer({ ...p, scenario, etePourri });
          for (const b of r.bilans) expect(Math.abs(b.totalActif - b.totalPassif)).toBeLessThan(1);
        }
      }
    }
    // Statut synchronisé avec le questionnaire et le texte du dossier
    expect(lireReponses(micro).statut).toBe('micro');
    expect(micro.textes?.juridique).toContain('micro-entreprise');
    const lignes = (r: typeof rm) => r.annees.map((a) => [a.ca, a.resultatNet, a.cafDisponible].map(Math.round));
    // eslint-disable-next-line no-console
    console.log('micro franchise', lignes(rm), 'prêt', rm.prets.map((x) => Math.round(x.montant)), '\nSASU assujettie', lignes(rs), 'prêt', rs.prets.map((x) => Math.round(x.montant)), 'TVA avancée', rs.plan.tvaAvancee);
    for (const [nom, p] of [['micro', micro], ['sasu', sasu]] as const) {
      for (const scenario of ['prudent', 'realiste', 'optimiste'] as const) {
        for (const etePourri of [false, true]) {
          const q = { ...p, scenario, etePourri };
          const r = calculer(q);
          // eslint-disable-next-line no-console
          console.log(nom, scenario, etePourri ? 'été pourri' : '', '→', verdict(r, controlesBanquier(q, r)).titre, '| résultat a1', Math.round(r.annees[0].resultatNet), '| CAF dispo', Math.round(r.annees[0].cafDisponible), '/ annuités', Math.round(r.annees[0].annuitesEmprunts));
        }
      }
    }
  });

  it('la machine d’occasion à 1 500 € sans SAV donne 3 alertes et une provision de 1 900 €', () => {
    const p = projetRecette();
    const r = calculer(p);
    const a = controlesBanquier(p, r);
    expect(a.filter((x) => /machine|italienne/i.test(x.titre)).length).toBe(3);
    expect(r.chargesMateriel.some((c) => Math.round(c.montant) === 1_900)).toBe(true);
  });

  it('les deux cas du rapport ont un titre négatif', () => {
    const p1 = { ...projetRecette(), scenario: 'prudent' as const, etePourri: true };
    const r1 = calculer(p1);
    expect(verdict(r1, controlesBanquier(p1, r1)).ton).toBe('negatif');
    const p2 = projetDepuisReponses({ ...REPONSES_PAR_DEFAUT, panierTTC: 7, moisOuverture: 6, moisFermeture: 8 });
    const r2 = calculer(p2);
    expect(verdict(r2, controlesBanquier(p2, r2)).ton).toBe('negatif');
  });

  it('panier à 10 € et point mort à 99 % donnent une alerte', () => {
    const p = projetRecette();
    if (p.pointsDeVente[0].ca.kind === 'frequentation') p.pointsDeVente[0].ca.panierMoyenTTC = 10;
    const r = calculer(p);
    expect(controlesBanquier(p, r).some((a) => a.code.startsWith('panier') && a.gravite !== 'ok')).toBe(true);
    // Point mort : on ajuste le loyer jusqu'à ce que le point mort soit entre 96 et 99 % du CA.
    const q = projetRecette();
    let rq = calculer(q);
    for (let loyer = 400; loyer < 20_000 && rq.seuil.caSeuil / rq.annees[0].ca < 0.96; loyer += 50) {
      q.pointsDeVente[0].emplacement.fixeMensuel = loyer;
      rq = calculer(q);
    }
    expect(rq.seuil.caSeuil / rq.annees[0].ca).toBeGreaterThan(0.95);
    expect(controlesBanquier(q, rq).some((a) => a.code === 'seuil' && a.gravite !== 'ok')).toBe(true);
  });

  it('masse salariale : pas de feu vert sans salarié ni à 37 %', () => {
    const p = projetRecette();
    p.personnel.etp = Array(12).fill(0);
    const r = calculer(p);
    const ms = controlesBanquier(p, r).find((a) => a.code === 'masse-salariale')!;
    expect(ms.detail).not.toContain('emploie des saisonniers');
    expect(ms.titre).toContain('Aucun salarié');
  });

  it('les textes du dossier destinés au banquier ne tutoient pas', () => {
    for (const statut of ['micro', 'ei', 'sas', 'nsp'] as const) {
      const p = projetRecette();
      changerFiscal(p, { statut });
      for (const scenario of ['prudent', 'realiste'] as const) {
        const q = { ...p, scenario, etePourri: scenario === 'prudent' };
        const r = calculer(q);
        const al = controlesBanquier(q, r);
        for (const x of risques(q, al, diagnostic(q, r))) {
          expect(x.titre, x.titre).not.toMatch(TUTOIEMENT);
          expect(x.constat, x.constat).not.toMatch(TUTOIEMENT);
        }
        for (const h of r.fiscal.hypotheses) expect(h).not.toMatch(TUTOIEMENT);
        for (const s of SECTIONS_BP) if (q.textes?.[s.id] === undefined) expect(texteSection(q, r, s.id)).not.toMatch(TUTOIEMENT);
      }
    }
  });

  it('la partie Moyens est préremplie, une partie vidée est signalée', () => {
    const p = projetRecette();
    const r = calculer(p);
    expect(texteSection(p, r, 'moyens')).toContain('Machine');
    expect(sectionsVides(p, r).map((s) => s.id)).not.toContain('moyens');
    p.textes = { ...p.textes, moyens: '' };
    expect(sectionsVides(p, r).map((s) => s.id)).toContain('moyens');
  });

  it('valeurs absurdes refusées', () => {
    const p = projetRecette();
    if (p.pointsDeVente[0].ca.kind === 'frequentation') p.pointsDeVente[0].ca.panierMoyenTTC = -5;
    p.pointsDeVente[0].joursPresence[0] = 40;
    expect(erreursProjet(p).length).toBe(2);
    expect(ENTRETIEN_PAR_DEFAUT.tva).toBe('nsp');
  });

  it('trésorerie négative en années 2 et 3 : alerte bloquante et découvert au passif (second rapport, point D)', () => {
    const p = projetRecette();
    changerFiscal(p, { statut: 'micro', tva: 'franchise' });
    p.personnel.remunerationDirigeant = 2_000;
    const r = calculer(p);
    const fin = r.mois.slice(12).map((m) => m.tresorerieFin);
    expect(Math.min(...fin)).toBeLessThan(0);
    const a = controlesBanquier(p, r);
    expect(a.some((x) => /^tresorerie-[23]$/.test(x.code) && x.gravite === 'bloquant')).toBe(true);
    expect(verdict(r, a).ton).toBe('negatif');
    for (const b of r.bilans) {
      expect(b.tresorerie).toBeGreaterThanOrEqual(0);
      expect(Math.abs(b.totalActif - b.totalPassif)).toBeLessThan(1);
    }
    expect(r.bilans[2].decouvert).toBeGreaterThan(0);
  });

  it('texte du seuil juste en micro quand le résultat est positif (point E) et sans faute (point I)', () => {
    const p = projetRecette();
    changerFiscal(p, { statut: 'micro', tva: 'franchise' });
    p.personnel.remunerationDirigeant = 2_500;
    const r = calculer(p);
    const s = controlesBanquier(p, r).find((x) => x.code === 'seuil');
    if (s && r.annees[0].resultatNet >= 0) expect(s.detail).not.toContain('perd de l’argent');
    const d = diagnostic(p, r);
    expect(d.explicationBanquier).not.toMatch(/de (avril|août|octobre)/);
  });

  it('« 25 jours par mois » donné au coach reste 25 jours (point H)', async () => {
    const { appliquerComplements } = await import('./interview/complements');
    const q = appliquerComplements(projetRecette(), { joursParMoisBoutique: 25 });
    expect(q.pointsDeVente[0].joursPresence.filter((j) => j > 0).every((j) => j === 25)).toBe(true);
    expect(Math.round(calculer(q).annees[0].ca)).toBe(71_145);
  });
});
