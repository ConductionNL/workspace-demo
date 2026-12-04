// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Opens a document in Euro-Office once, off camera, so the editor is warm
// when the movie opens the collegeadvies. Run by prep.sh with FILE_ID (a
// .docx in the administrator's files) and ADMIN_PASSWORD set.
const { chromium } = require('playwright');
const { url } = require('./movie.json');

const base = (process.env.MOVIE_BASE || url).replace(/\/$/, '');

(async () => {
  if (!process.env.FILE_ID) throw new Error('no FILE_ID');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  try {
    await page.goto(base + '/login');
    await page.fill('#user', 'admin');
    await page.fill('#password', process.env.ADMIN_PASSWORD || 'admin');
    await Promise.all([page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 60000 }), page.press('#password', 'Enter')]);
    await page.goto(`${base}/index.php/apps/files/files/${process.env.FILE_ID}?dir=/&openfile=true`);
    const t0 = Date.now();
    // A cold editor has taken up to two minutes to show its toolbar.
    for (let i = 0; i < 180; i++) {
      await page.waitForTimeout(1000);
      const editor = page.frames().find((f) => f.name() === 'frameEditor');
      const ready = editor && await editor.evaluate(() => !!document.querySelector('#toolbar .tabs, .toolbar .ribtab, #id-toolbar-full')).catch(() => false);
      if (ready) {
        console.log(`office warm after ${Math.round((Date.now() - t0) / 1000)} s`);
        return;
      }
    }
    throw new Error('the editor did not open within three minutes');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message.split('\n')[0]); process.exit(1); });
