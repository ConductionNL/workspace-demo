// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// Signs Ilse in once, off camera, and opens her start page, PortalIQ, the
// page editor and the public portal, so the first sign-in on camera does not
// wait for a cold demo: on a fresh image her start page took longer than the
// recorder's click allows. Run by prep.sh with HOME_ID set.
const { chromium } = require('playwright');
const { actors, url } = require('./movie.json');

const base = (process.env.MOVIE_BASE || url).replace(/\/$/, '');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  try {
    const t0 = Date.now();
    await page.goto(base + '/login');
    await page.fill('#user', actors.ilse.user);
    await page.fill('#password', actors.ilse.password);
    await page.press('#password', 'Enter');
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 180000 });
    await page.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => {});
    console.log(`start page after ${Math.round((Date.now() - t0) / 1000)} s`);
    for (const path of ['/apps/portaliq/portals', `/apps/portaliq/pages/${process.env.HOME_ID}/layout`]) {
      await page.goto(base + path);
      await page.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => {});
    }
    await page.goto(`${base}/index.php/apps/portaliq/site?portal=${process.env.PORTAL || 'woo-zuiddrecht'}`);
    await page.waitForLoadState('networkidle', { timeout: 120000 }).catch(() => {});
    console.log(`warm after ${Math.round((Date.now() - t0) / 1000)} s`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message.split('\n')[0]); process.exit(1); });
