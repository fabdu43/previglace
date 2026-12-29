// Largeur de l espace CONNECTÉ de 320 à 1280 px, 7 onglets (compte de test local : EMAIL_RECETTE, MDP_RECETTE, URL_RECETTE).
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const w of [320, 360, 375, 390, 412, 768, 1280]) {
    const p = await (await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 800 } })).newPage();
    await p.goto((process.env.URL_RECETTE || 'http://127.0.0.1:3922') + '/connexion?suite=/app'); await p.fill('input[name=email]', process.env.EMAIL_RECETTE); await p.fill('input[name=motDePasse]', process.env.MDP_RECETTE); await p.click('button[type=submit]'); await p.waitForURL('**/app'); await p.waitForTimeout(600);
    const r = [];
    for (const o of ['Interview avec le coach', 'Questionnaire rapide', 'Prévisionnel', 'Mes hypothèses', 'Coach : mois difficiles', 'Poser une question', 'Dossier banque']) { await p.click(`text=${o}`); await p.waitForTimeout(250); r.push(await p.evaluate(() => document.documentElement.scrollWidth)); }
    const btn = await p.evaluate(() => [...document.querySelectorAll('header.top button')].map((x) => `${x.innerText}:${Math.round(x.getBoundingClientRect().right)}`).join(', '));
    console.log(`${Math.max(...r) <= w ? '✓' : '✗'} ${w} px : ${r.join('/')} | ${btn}`);

    await p.context().close();
  }
  await b.close();
})();
