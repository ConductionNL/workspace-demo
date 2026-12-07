// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The woo-portal movie: Ilse Brouwer, web editor of Zuiddrecht, builds the
// home page of the portal "Woo-publicaties Zuiddrecht" from an empty page in
// PortalIQ's page editor. She drags four blocks in from the palette, moves
// and resizes one, undoes and redoes, saves a draft and publishes. Then Henk
// Bakker, a resident, opens the live portal without signing in, searches,
// filters on a Woo information category and opens a council decision with
// its PDF. prep.sh provisions the portal off camera (an administrator's job
// in PortalIQ) and prints PORTAL. Run it with ./demo movie woo-portal.
const { Movie } = require('../lib/record');

const movie = new Movie(__dirname);
const { base, log } = movie;
const portal = process.env.PORTAL || 'woo-zuiddrecht';
const PORTAL_TITLE = 'Woo-publicaties Zuiddrecht';
const HEADING = 'Openbaar gemaakt door Gemeente Zuiddrecht';
const DECISION = 'Raadsbesluit krediet verlichting fietspad Lindelaan';

// A drag the viewer sees: the drawn pointer glides to the handle, the mouse
// goes down, and the pointer travels in small steps to the drop point with
// real mouse moves, so the browser runs its own drag and drop (HTML5 from the
// palette, GridStack on the grid).
async function dragTo(page, from, to, { steps = 45 } = {}) {
  await from.scrollIntoViewIfNeeded().catch(() => {});
  const a = await from.boundingBox();
  if (!a) throw new Error('nothing to drag');
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  await movie.glide(page, start);
  await page.waitForTimeout(250);
  await page.evaluate(([x, y]) => window.__movieCursor && window.__movieCursor(x, y, true), [start.x, start.y]);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    const x = start.x + (to.x - start.x) * e;
    const y = start.y + (to.y - start.y) * e;
    await page.mouse.move(x, y);
    await page.evaluate(([cx, cy]) => window.__movieCursor && window.__movieCursor(cx, cy), [x, y]).catch(() => {});
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  await page.mouse.up();
  page.movieMouse = to;
}

const canvasOf = (page) => page.getByTestId('designer-canvas');
const cellOf = (page, key) => canvasOf(page).locator(`[data-widget-key="${key}"]`).first();

// A drop point on the canvas: share of its width, and just below a placed
// block (or at the top when none is named).
async function dropPoint(page, share, below) {
  const c = await canvasOf(page).boundingBox();
  let y = c.y + 30;
  for (const key of [].concat(below || [])) {
    const b = await cellOf(page, key).boundingBox();
    if (b) y = Math.max(y, b.y + b.height + 18);
  }
  return { x: c.x + c.width * share, y };
}

// Searches the palette for word and drags the entry for key onto the canvas.
async function place(page, word, key, card, to) {
  const search = page.getByTestId('widget-palette-search');
  await search.fill('');
  await search.pressSequentially(word, { delay: 80 });
  const tile = page.getByTestId(`widget-palette-tile-${key}`);
  await tile.waitFor({ timeout: 10000 });
  await movie.card(page, card, 1500);
  await dragTo(page, tile, await to());
  await cellOf(page, key).waitFor({ timeout: 10000 });
  await movie.look(page, 1000);
}

// Fills an inspector field of the selected block at viewer speed.
async function type(page, name, text, delay = 35) {
  const field = page.getByTestId(`designer-field-${name}`);
  await field.waitFor({ timeout: 10000 });
  const input = (await field.evaluate((n) => ['INPUT', 'TEXTAREA'].includes(n.tagName))) ? field : field.locator('input, textarea').first();
  await input.click();
  await input.pressSequentially(text, { delay });
}

// The grid cell of a block, as GridStack keeps it: "x6 y2 w4".
async function geometry(page, key) {
  return cellOf(page, key).evaluate((n) => {
    const g = n.closest('.grid-stack-item');
    return g ? `x${g.getAttribute('gs-x')} y${g.getAttribute('gs-y')} w${g.getAttribute('gs-w')}` : '';
  });
}

async function ilseBuilds(page) {
  const { user, password } = movie.config.actors.ilse;
  await movie.step('login', page, async () => {
    await movie.visit(page, base + '/login', { until: page.locator('#user') });
    await movie.card(page, 'login.start');
    await movie.login(page, user, password);
    await movie.ready(page);
  });

  // Editor action: none yet. From the portals list to the empty home page in the page editor.
  await movie.step('open', page, async () => {
    await movie.card(page, 'open.app', 2000);
    await movie.openApp(page, ['Portaliq', 'PortalIQ'], `${base}/apps/portaliq/`);
    const portals = page.getByRole('link', { name: /^\s*(Portals|Portalen)\s*$/ }).first();
    const row = page.getByRole('row').filter({ hasText: 'woo.zuiddrecht' }).first();
    await movie.ready(page, { go: () => portals.click(), until: row });
    await movie.card(page, 'open.portal');
    await movie.ready(page, { go: () => row.locator('td').nth(1).click(), until: page.getByRole('tab').filter({ hasText: /Pagina/ }).first() });
    await movie.ready(page, { go: () => page.getByRole('tab').filter({ hasText: /Pagina/ }).first().click() });
    const pageRow = page.locator('tr').filter({ hasText: PORTAL_TITLE }).first();
    await movie.ready(page, { go: () => page.getByText('Alles weergeven', { exact: true }).first().click(), until: pageRow });
    await pageRow.getByRole('button').last().click();
    const layout = page.getByRole('menuitem').filter({ hasText: /Indeling|Layout/ }).first();
    await movie.ready(page, { go: () => layout.click(), until: page.getByTestId('designer-empty') });
    await movie.card(page, 'open.page');
  });

  // Editor action: open the palette and drag blocks from it onto the grid.
  await movie.step('build', page, async () => {
    await movie.ready(page, { go: () => page.getByTestId('designer-add-widget').click(), until: page.getByTestId('widget-palette') });
    await movie.card(page, 'build.palette');
    await place(page, 'kop', 'nlHeading', 'build.heading', () => dropPoint(page, 0.06));
    await cellOf(page, 'nlHeading').click();
    await movie.card(page, 'build.headingText', 1500);
    await type(page, 'text', HEADING, 45);
    await movie.look(page, 900);
    await place(page, 'alinea', 'nlParagraph', 'build.paragraph', () => dropPoint(page, 0.06, 'nlHeading'));
    await cellOf(page, 'nlParagraph').click();
    await type(page, 'text', 'Hier vindt u de besluiten, raadsstukken en rapporten die de gemeente openbaar maakt onder de Wet open overheid.', 22);
    await movie.look(page, 900);
    await place(page, 'links', 'nlLinkList', 'build.links', () => dropPoint(page, 0.06, 'nlParagraph'));
    await cellOf(page, 'nlLinkList').click();
    await type(page, 'heading', 'Veel gezocht', 60);
    const links = page.getByTestId('designer-field-links');
    const linksInput = (await links.evaluate((n) => n.tagName === 'TEXTAREA')) ? links : links.locator('textarea').first();
    await linksInput.fill(JSON.stringify([
      { label: 'Fietspad Lindelaan', href: '/?_search=fietspad' },
      { label: 'Woo-besluiten', href: '/?f.wooCategory=infocat014' },
      { label: 'Raadsstukken', href: '/?f.wooCategory=infocat008' },
    ]));
    await movie.look(page, 900);
  });

  // Editor action: move a block by its title bar, resize it by its corner, undo and redo.
  await movie.step('arrange', page, async () => {
    await movie.card(page, 'arrange.move', 1500);
    const para = await cellOf(page, 'nlParagraph').boundingBox();
    const c = await canvasOf(page).boundingBox();
    // The block follows its title bar, held in the middle: its left edge goes
    // to the middle of the grid, so it sits beside the six-column paragraph.
    const bar = cellOf(page, 'nlLinkList').locator('header').first();
    const b = await bar.boundingBox();
    await dragTo(page, bar, { x: c.x + c.width / 2 + b.width / 2 + 12, y: para.y + 12 });
    await movie.look(page, 1200);
    log('link list after the move:', await geometry(page, 'nlLinkList'));
    await movie.card(page, 'arrange.resize', 1500);
    const item = cellOf(page, 'nlLinkList').locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " grid-stack-item ")][1]');
    await item.hover();
    const handle = item.locator('.ui-resizable-se').first();
    const h = await handle.boundingBox();
    if (h) await dragTo(page, handle, { x: c.x + c.width - 8, y: h.y + h.height / 2 }, { steps: 30 });
    else log('no resize handle on the link list');
    await movie.look(page, 1200);
    log('link list after the resize:', await geometry(page, 'nlLinkList'));
    await movie.card(page, 'arrange.undo', 1500);
    await page.getByTestId('designer-undo').click();
    await movie.look(page, 1300);
    await page.getByTestId('designer-redo').click();
    await movie.look(page, 1300);
  });

  // Editor action: the OpenCatalogi search block, dropped below the other blocks.
  await movie.step('search-block', page, async () => {
    await place(page, 'zoeken', 'federatedSearch', 'build.search', () => dropPoint(page, 0.06, ['nlParagraph', 'nlLinkList']));
    await cellOf(page, 'federatedSearch').scrollIntoViewIfNeeded();
    await movie.look(page, 1800);
  });

  // Editor action: save a draft, then publish.
  await movie.step('publish', page, async () => {
    await page.getByTestId('designer-save-draft').scrollIntoViewIfNeeded();
    await movie.card(page, 'publish.draft', 1500);
    await movie.ready(page, { go: () => page.getByTestId('designer-save-draft').click(), until: page.getByTestId('designer-notice') });
    await movie.look(page, 1500);
    await movie.card(page, 'publish.go', 1500);
    await page.getByTestId('designer-publish').click();
    const confirm = page.getByTestId('publish-page-confirm');
    await confirm.waitFor({ timeout: 10000 });
    await movie.look(page, 1200);
    await movie.ready(page, { go: () => confirm.click(), until: page.getByTestId('designer-notice') });
    await movie.card(page, 'publish.done');
    movie.poster(page);
  });
}

async function henkSearches(page) {
  // The resident's first page loads off camera: he arrives on the portal.
  await movie.step('resident', page, async () => {
    await movie.visit(page, `${base}/index.php/apps/portaliq/site?portal=${portal}`, { until: page.getByText(HEADING).first() });
    await movie.introduce(page);
    await movie.card(page, 'resident.home');
  });
  await movie.step('search', page, async () => {
    const form = page.getByTestId('federated-search-form');
    const box = form.locator('input').first();
    // The search sits near the top of the window, so the caption card stays clear of the filters.
    await box.evaluate((el) => { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); window.scrollBy({ top: -90, behavior: 'smooth' }); });
    await movie.pause(page, 900);
    await movie.card(page, 'search.type', 1500);
    await box.click();
    await box.pressSequentially('fietspad', { delay: 110 });
    await movie.ready(page, { go: () => form.getByRole('button', { name: /Zoeken/ }).click(), until: page.getByTestId('federated-search-result').filter({ hasText: DECISION }).first() });
    // The suggestions under the field stay open after a search; Escape closes them.
    await page.keyboard.press('Escape');
    await movie.card(page, 'search.results');
    const facet = page.getByTestId('federated-search-facet-infocat008');
    await movie.card(page, 'search.filter', 1500);
    await movie.ready(page, { go: () => page.getByTestId('federated-search-facets').locator('label').filter({ has: facet }).click() });
    await movie.look(page, 1800);
  });
  await movie.step('decision', page, async () => {
    const hit = page.getByTestId('federated-search-result').filter({ hasText: DECISION }).getByTestId('federated-search-result-link').first();
    await movie.ready(page, { go: () => hit.click(), until: page.getByRole('heading', { name: DECISION }).first() });
    await movie.card(page, 'decision.open');
    const view = page.getByRole('link', { name: /Bekijken 02-raadsbesluit/ }).first();
    await view.scrollIntoViewIfNeeded();
    // The link opens a new tab on the site; the movie keeps it in this window.
    await view.evaluate((a) => a.removeAttribute('target'));
    await movie.card(page, 'decision.pdf', 1500);
    await movie.ready(page, { go: () => view.click(), until: page.locator('iframe, .pdfViewer, #viewer').first() });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await movie.look(page, 3000);
  });
}

(async () => {
  let failed = false;
  try {
    const ilse = await movie.actor('ilse');
    await movie.shot('ilse', () => ilseBuilds(ilse));
    const henk = await movie.actor('henk');
    await movie.shot('henk', () => henkSearches(henk));
  } catch (e) {
    failed = true;
    log('stopped', e.message.split('\n')[0]);
    await movie.snapshot('stopped');
  }
  await movie.finish();
  process.exit(failed ? 1 : 0);
})();
