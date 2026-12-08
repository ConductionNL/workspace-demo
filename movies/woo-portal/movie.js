// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The woo-portal movie: Ilse Brouwer, web editor of Zuiddrecht, builds the
// home page of the portal "Woo-publicaties Zuiddrecht" from an empty page in
// PortalIQ's page editor. She drags four blocks in from the widget picker,
// sets their content in their settings dialogs, moves and resizes one, undoes
// and redoes, saves a draft and publishes. Then Henk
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
// widget picker, GridStack on the grid).
// A page call during a native drag can block until the drag ends; the drawn
// pointer is only decoration, so its updates give up after a moment.
const within = (promise, ms) => Promise.race([promise.catch(() => {}), new Promise((done) => setTimeout(done, ms))]);

async function dragTo(page, from, to, { steps = 24, ms = 900 } = {}) {
  await from.scrollIntoViewIfNeeded().catch(() => {});
  const a = await from.boundingBox();
  if (!a) throw new Error('nothing to drag');
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  await movie.glide(page, start);
  // Over the handle the way the e2e suite does it, so the drag starts on it.
  await from.hover({ force: true, timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(250);
  // The drawn pointer travels on its own in the page: page calls can wait
  // while Chromium runs a native drag, mouse moves cannot.
  await within(page.evaluate(([x0, y0, x1, y1, d]) => {
    if (!window.__movieCursor) return;
    window.__movieCursor(x0, y0, true);
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / d);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      window.__movieCursor(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [start.x, start.y, to.x, to.y, ms]), 500);
  log(`drag from ${Math.round(start.x)},${Math.round(start.y)} to ${Math.round(to.x)},${Math.round(to.y)}`);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.move(to.x + 2, to.y + 2, { steps: 2 });
  await page.mouse.up();
  // The drawn pointer finishes its path before the next action.
  await page.waitForTimeout(Math.max(0, ms - 300));
  log('drag dropped');
  page.movieMouse = to;
}

// Drags a widget picker card onto the page with the picker's own HTML5
// events, sent in the page: Playwright's interception of a native drag hangs
// under the movie recorder. The picker folds into its tray on dragstart, the
// drop outline follows the dragover events, and the drop places the widget;
// the drawn pointer travels the same path.
async function dragCard(page, card, to, { ms = 900, steps = 24 } = {}) {
  await card.scrollIntoViewIfNeeded().catch(() => {});
  const a = await card.boundingBox();
  if (!a) throw new Error('no card to drag');
  const start = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  await movie.glide(page, start);
  await page.waitForTimeout(250);
  log(`card drag from ${Math.round(start.x)},${Math.round(start.y)} to ${Math.round(to.x)},${Math.round(to.y)}`);
  const handle = await card.elementHandle();
  const result = await page.evaluate(async ([el, x0, y0, x1, y1, d, n]) => {
    const dt = new DataTransfer();
    const fire = (target, type, x, y) => target && target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: x, clientY: y }));
    const cursor = (x, y, press) => window.__movieCursor && window.__movieCursor(x, y, press);
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    cursor(x0, y0, true);
    fire(el, 'dragstart', x0, y0);
    await frame();
    let over = null;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const x = x0 + (x1 - x0) * e;
      const y = y0 + (y1 - y0) * e;
      cursor(x, y);
      const target = document.elementFromPoint(x, y);
      if (target !== over) { fire(target, 'dragenter', x, y); over = target; }
      fire(target, 'dragover', x, y);
      await new Promise((r) => setTimeout(r, d / n));
    }
    const target = document.elementFromPoint(x1, y1);
    fire(target, 'dragover', x1, y1);
    const dropped = fire(target, 'drop', x1, y1);
    fire(el.isConnected ? el : document, 'dragend', x1, y1);
    return { target: target && (target.dataset.testid || target.className || target.tagName), dropped };
  }, [handle, start.x, start.y, to.x, to.y, ms, steps]);
  log(`card dropped on ${JSON.stringify(result)}`);
  page.movieMouse = to;
}

const canvasOf = (page) => page.getByTestId('designer-canvas');
const cellOf = (page, key) => canvasOf(page).locator(`[data-widget-key="${key}"]`).first();
const pickerOf = (page) => page.getByTestId('designer-widget-picker');
const settingsOf = (page) => page.getByTestId('designer-configure-dialog');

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

// Opens the widget picker with Blok toevoegen.
async function openPicker(page) {
  await movie.ready(page, { go: () => page.getByTestId('designer-add-widget').click(), until: pickerOf(page).locator('.cn-widget-picker__card').first() });
}

// Searches the picker for word and drags the card for key onto the canvas.
// The picker folds into its tray while the card is dragged, the drop outline
// shows where it lands, and the picker comes back after the drop.
async function place(page, word, key, card, to) {
  const search = pickerOf(page).getByRole('textbox').first();
  await search.fill('');
  await search.pressSequentially(word, { delay: 80 });
  const tile = pickerOf(page).getByTestId(`cn-widget-picker-card-${key}`);
  await tile.waitFor({ timeout: 10000 });
  await movie.card(page, card, 1500);
  log(`place ${key}`);
  await dragCard(page, tile, await to());
  await cellOf(page, key).waitFor({ timeout: 10000 });
  log(`placed ${key}`);
  await movie.look(page, 1000);
}

// The text field of a field in the open settings dialog.
function field(page, name) {
  return settingsOf(page).getByTestId(`field-list-form-${name}`);
}

// Types text into a field of the open settings dialog at viewer speed.
async function type(page, name, text, delay = 35) {
  const input = field(page, name);
  await input.waitFor({ timeout: 10000 });
  await input.click();
  await input.pressSequentially(text, { delay });
}

// Saves the open settings dialog; the block shows what was set.
async function saveSettings(page) {
  await movie.look(page, 700);
  await settingsOf(page).getByTestId('cn-widget-style-save').click();
  await settingsOf(page).waitFor({ state: 'detached', timeout: 10000 });
  await movie.look(page, 900);
}

// Opens the settings dialog of a placed block with Instellen in its title bar.
async function configure(page, key) {
  const id = (await cellOf(page, key).getAttribute('data-testid')).replace(/^designer-widget-/, '');
  await page.getByTestId(`designer-configure-${id}`).click();
  await field(page, 'text').or(field(page, 'heading')).first().waitFor({ timeout: 10000 });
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

  // Editor action: open the widget picker and drag cards from it onto the grid.
  await movie.step('build', page, async () => {
    await openPicker(page);
    await movie.card(page, 'build.picker');
    await place(page, 'kop', 'nlHeading', 'build.heading', () => dropPoint(page, 0.06));
    // A heading needs its text, so its settings open as soon as it lands.
    await field(page, 'text').waitFor({ timeout: 10000 });
    await movie.card(page, 'build.headingText', 1500);
    await type(page, 'text', HEADING, 45);
    await saveSettings(page);
    await pickerOf(page).locator('.cn-widget-picker__card').first().waitFor({ timeout: 10000 });
    await place(page, 'alinea', 'nlParagraph', 'build.paragraph', () => dropPoint(page, 0.06, 'nlHeading'));
    await place(page, 'links', 'nlLinkList', 'build.links', () => dropPoint(page, 0.06, 'nlParagraph'));
    await pickerOf(page).getByTestId('cn-widget-picker-cancel').click();
    await pickerOf(page).waitFor({ state: 'detached', timeout: 10000 });
    await movie.look(page, 600);
  });

  // Editor action: fill the paragraph and the link list through their settings.
  await movie.step('settings', page, async () => {
    await movie.card(page, 'build.settings', 1500);
    await configure(page, 'nlParagraph');
    await type(page, 'text', 'Hier vindt u de besluiten, raadsstukken en rapporten die de gemeente openbaar maakt onder de Wet open overheid.', 22);
    await saveSettings(page);
    await configure(page, 'nlLinkList');
    await type(page, 'heading', 'Veel gezocht', 60);
    await field(page, 'links').fill(JSON.stringify([
      { label: 'Fietspad Lindelaan', href: '/?_search=fietspad' },
      { label: 'Woo-besluiten', href: '/?f.wooCategory=infocat014' },
      { label: 'Raadsstukken', href: '/?f.wooCategory=infocat008' },
    ]));
    await saveSettings(page);
  });

  // Editor action: move a block, resize it by its corner, undo and redo.
  await movie.step('arrange', page, async () => {
    await movie.card(page, 'arrange.move', 1500);
    const para = await cellOf(page, 'nlParagraph').boundingBox();
    const c = await canvasOf(page).boundingBox();
    // The block follows its title bar, held at its name: its left edge goes
    // to the middle of the grid, so it sits beside the six-column paragraph.
    const name = cellOf(page, 'nlLinkList').locator('header span').first();
    const n = await name.boundingBox();
    const item = await cellOf(page, 'nlLinkList').boundingBox();
    const grip = n.x + n.width / 2 - item.x;
    await dragTo(page, name, { x: c.x + c.width / 2 + grip + 12, y: para.y + 12 });
    await movie.look(page, 1200);
    log('link list after the move:', await geometry(page, 'nlLinkList'));
    await movie.card(page, 'arrange.resize', 1500);
    const gridItem = cellOf(page, 'nlLinkList').locator('xpath=ancestor::div[contains(concat(" ", @class, " "), " grid-stack-item ")][1]');
    await gridItem.hover();
    const handle = gridItem.locator('.ui-resizable-se').first();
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
    await openPicker(page);
    await place(page, 'zoeken', 'federatedSearch', 'build.search', () => dropPoint(page, 0.06, ['nlParagraph', 'nlLinkList']));
    if (await settingsOf(page).isVisible().catch(() => false)) {
      log('the search block opened its settings');
      await saveSettings(page);
    }
    await pickerOf(page).getByTestId('cn-widget-picker-cancel').click();
    await pickerOf(page).waitFor({ state: 'detached', timeout: 10000 });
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
    const confirm = page.getByTestId('cn-publish-page-confirm');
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
    // Off camera until a page of the PDF is drawn, in the page or its viewer
    // frame: the viewer's shell shows white before the document is in.
    await movie.ready(page, {
      go: () => view.click(),
      until: async () => {
        const drawn = '.pdfViewer .page canvas, .pdfViewer .textLayer span, embed[type="application/pdf"]';
        for (let i = 0; i < 60; i++) {
          for (const frame of page.frames()) {
            if (await frame.locator(drawn).first().isVisible().catch(() => false)) return;
          }
          await page.waitForTimeout(500);
        }
      },
    });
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
