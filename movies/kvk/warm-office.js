// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Opens the confirmation letter in Euro-Office once, off camera, so the
// editor is warm when the movie opens it. Run by prep.sh with CASE_ID set.
const { chromium } = require('playwright');
const { actors, url } = require('./movie.json');

const base = (process.env.MOVIE_BASE || url).replace(/\/$/, '');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  try {
    await page.goto(base + '/login');
    await page.fill('#user', actors.sanne.user);
    await page.fill('#password', actors.sanne.password);
    await Promise.all([page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 60000 }), page.press('#password', 'Enter')]);
    await page.goto(`${base}/apps/dossiq/cases/${process.env.CASE_ID}?_tab=case-files`);
    const row = page.locator('tr', { hasText: 'Bevestiging inschrijving' }).first();
    await row.waitFor({ timeout: 60000 });
    await row.locator('button').last().click();
    await page.getByRole('menuitem', { name: 'Openen in editor' }).first().click();
    const t0 = Date.now();
    // A cold editor has taken up to two minutes to show its toolbar.
    for (let i = 0; i < 120; i++) {
      await page.waitForTimeout(1000);
      const editor = page.frames().find((f) => f.name() === 'frameEditor');
      const ready = editor && await editor.evaluate(() => !!document.querySelector('#toolbar .tabs, .toolbar .ribtab, #id-toolbar-full')).catch(() => false);
      if (ready) {
        console.log(`office warm after ${Math.round((Date.now() - t0) / 1000)} s`);
        return;
      }
    }
    throw new Error('the editor did not open within two minutes');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message.split('\n')[0]); process.exit(1); });
