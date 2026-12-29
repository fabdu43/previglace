/**
 * Recette dans un vrai navigateur (Playwright), sur le site compilé en mode démo :
 *   npm run build && PORT=3920 node .next/standalone/server.js &   puis   node scripts/recette-navigateur.cjs [projet.json]
 * Vérifie : questionnaire qui refuse -5 € (B), PDF avec les 12 mois de trésorerie et la couverture en couleur (C),
 * Mes hypothèses sans débordement sur téléphone (J).
 */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const URL = process.env.URL_RECETTE || 'http://127.0.0.1:3920/app';
const CLE = 'previglace:projet:v1';
const echecs = [];
const verifier = (ok, nom, detail = '') => { console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${nom}${detail ? ` : ${detail}` : ''}`); if (!ok) echecs.push(nom); };

(async () => {
  const projet = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : null;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(URL);
  const charger = async (pr) => { await p.evaluate(([k, j]) => localStorage.setItem(k, j), [CLE, JSON.stringify(pr)]); await p.reload(); await p.waitForTimeout(600); };
  let base = projet ?? JSON.parse(await p.evaluate((k) => localStorage.getItem(k), CLE) || 'null');
  if (!base) { await p.waitForTimeout(800); base = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), CLE)); }

  // B. Questionnaire : -5 € de panier refusé, rien n'est enregistré.
  await charger({ ...base, entretien: { reponses: { panierTTC: 6 }, faites: [], courante: 'panierTTC' } });
  await p.click('nav.tabs button:has-text("Questionnaire rapide")');
  await p.selectOption('.entretien select.liste', 'autre');
  await p.fill('input[aria-label="Autre montant"]', '-5');
  const message = await p.locator('.entretien [role=alert]').first().innerText().catch(() => '');
  const bouton = await p.locator('.entretien button[type=submit]:has-text("Valider")').isDisabled();
  verifier(!!message && bouton, 'B. -5 € affiche un message et bloque Valider', message);
  const apres = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), CLE));
  verifier(!(apres.entretien?.faites ?? []).includes('panierTTC'), 'B. rien n’est enregistré');

  // C. PDF du dossier.
  await charger(base);
  await p.click('nav.tabs button:has-text("Dossier banque")');
  await p.waitForTimeout(300);
  await p.emulateMedia({ media: 'print' });
  const pdf = path.join(os.tmpdir(), `dossier-${Date.now()}.pdf`);
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: false });
  const texte = execFileSync('pdftotext', ['-layout', pdf, '-']).toString();
  const pages = texte.split('\f');
  const pageTreso = pages.find((x) => x.includes('Plan de trésorerie, année 1')) ?? '';
  const mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const manquants = mois.filter((m) => !pageTreso.includes(m));
  verifier(manquants.length === 0, 'C. les 12 mois de trésorerie sont dans le PDF', manquants.join(', '));
  const info = execFileSync('pdfinfo', ['-f', '1', '-l', '40', pdf]).toString();
  verifier(/Page\s+\d+ size:\s+841\.\d+ x 59\d/.test(info), 'C. une page en paysage pour la trésorerie');
  // Couverture : fond foncé imprimé même sans « graphiques d'arrière-plan ».
  const fond = await p.$eval('.cover', (e) => getComputedStyle(e).printColorAdjust || getComputedStyle(e).webkitPrintColorAdjust);
  verifier(fond === 'exact', 'C. couverture imprimée en couleur', fond);
  console.log('   PDF :', pdf, `(${pages.length - 1} pages)`);
  await p.emulateMedia({ media: 'screen' });

  // J. Téléphone : Mes hypothèses tient dans l'écran.
  const tel = await b.newContext({ ...devices['iPhone 13'] });
  const t = await tel.newPage();
  await t.goto(URL);
  await t.evaluate(([k, j]) => localStorage.setItem(k, j), [CLE, JSON.stringify(base)]);
  await t.reload(); await t.waitForTimeout(600);
  for (const o of ['Mes hypothèses', 'Prévisionnel', 'Dossier banque', 'Questionnaire rapide']) {
    await t.click(`nav.tabs button:has-text("${o}")`);
    await t.waitForTimeout(300);
    const l = await t.evaluate(() => document.documentElement.scrollWidth);
    verifier(l <= 400, `J. ${o} tient sur téléphone`, `${l} px pour 390`);
  }
  await b.close();
  if (echecs.length) { console.log(`\n${echecs.length} échec(s)`); process.exit(1); }
  console.log('\nTout est bon.');
})();
