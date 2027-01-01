// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Nextcloud and OpenProject movie (design-system preview/films/op-connect/SCRIPT.md), at the
// Ministerie van Voorbeeldzaken: Wouter links Lieke Brouwer's mail about the Kamer deadline to the
// work package of the Wdto implementation plan (#58412) and makes a Deck card from it; Jesse Kramer
// sees both on the work package in OpenProject and moves the card to Done. Two windows, one clip each.
// MOVIE_LANG=nl (./demo movie op-connect --lang nl) opens the stage with &lang=nl: the story text in
// Dutch under the Dutch captions; the controls stay English, as the demo's UI.
//
// The login is the demo's own page. Every other screen is the demo's stage (/stage/, see
// demos/ministry/README.md): design-system boards filled with the seed, one preloaded frame per
// state, each reached by a click on a real control. The stage is drawn at 1440 x 900, so the movie
// records at that size (movie.json "size") and the login page with it: no seam between the two.
//
// Run it with ./demo movie op-connect, which resets the demo and runs prep.sh first.
const { Movie } = require('../lib/record');

const movie = new Movie(__dirname);
const { base, log } = movie;
const STAGE = movie.config.stage || '/stage/';
const WP = process.env.WP_ID || '58412';
// The seed the stage shows (demos/ministry: the thread in Wouter's folder Wdto / Kamer, Jesse's Deck
// board). The card and the list are the stage's data-card and data-list keys, English in both takes.
const SEED = {
  query: 'Wdto',
  workPackage: 'Implementatieplan Wdto, fase 2',
  card: 'Move the phase 2 deadline to 12 November',
  done: 'Done',
};
const LANG = movie.lang === 'nl' ? 'nl' : 'en';

// One state's frame on the stage.
const frame = (page, state) => page.frameLocator(`iframe[data-state="${state}"]`);
const onStage = (page, state) => page.waitForFunction((s) => window.stage && window.stage.state === s, state, { timeout: 10000 });

// A caption card whose leader points at a locator inside a stage frame: card.js resolves selectors
// in the top page only, so the target goes as the locator's box.
async function cardAt(page, key, target, hold) {
  const card = movie.caption(key);
  const box = target ? await target.boundingBox({ timeout: 3000 }).catch(() => null) : null;
  if (box) card.target = { x: box.x, y: box.y, width: box.width, height: box.height };
  else if (target) log(`no box for the target of ${key}`);
  await movie.present(page, key, card, card.text, hold);
}

// The pointer rests on what the card is about.
async function rest(page, target) {
  const box = await target.boundingBox({ timeout: 3000 }).catch(() => null);
  if (box) await movie.glide(page, { x: box.x + Math.min(box.width / 2, 160), y: box.y + box.height / 2 });
}

// Signs in on the demo's login page, straight into the stage (redirect_url): the stage loads off
// camera, so the viewer goes from the login to the first board.
async function signIn(page, who, card) {
  const { user, password } = movie.config.actors[who];
  const to = `${STAGE}?as=${who}&lang=${LANG}&film=1`;
  await movie.visit(page, `${base}/login?redirect_url=${encodeURIComponent(to)}`, { until: page.locator('#user') });
  if (card) await movie.card(page, card);
  await page.locator('#user').pressSequentially(user, { delay: 40 });
  await page.locator('#password').pressSequentially(password, { delay: 30 });
  // The card is read before Sign in: the cut of the load starts no later than the card's reading
  // end, so a card still being read would keep the blank page between login and stage on camera.
  await movie.read(page);
  await movie.ready(page, {
    go: () => Promise.all([
      page.waitForURL((u) => u.pathname.startsWith(STAGE), { timeout: 60000 }),
      page.click('button[type=submit]'),
    ]),
    until: async () => {
      await page.waitForFunction(() => window.stage && window.stage.ready(), null, { timeout: 60000 });
      // ready() is true once the frames are filled, but the shown frame is painted later: on a
      // runner about half a second, which the cut kept on camera as a blank page. Wait for two
      // paints of the shown frame, plus a margin for the recorder, before the cut ends.
      await page.evaluate(() => new Promise((done) => {
        const f = document.querySelector('iframe.state.on');
        const w = (f && f.contentWindow) || window;
        w.requestAnimationFrame(() => w.requestAnimationFrame(() => done()));
      }));
      await page.waitForTimeout(800);
    },
  });
}

// Opens an app from the bar's apps menu, as a person does: All apps, then the app's row.
async function fromAppsMenu(page, state, app, next) {
  const f = frame(page, state);
  await f.getByRole('button', { name: 'All apps' }).click();
  await movie.pause(page, 500);
  await f.locator(`[data-stage-menu="apps"] [data-app="${app}"]`).click();
  await onStage(page, next);
  await movie.look(page, 600);
}

// Drags a Deck card to another list with the drawn pointer: press, glide (1.2 s), release.
async function drag(page, state, title, list) {
  const f = frame(page, state);
  const card = f.locator(`.dcard[data-card="${title}"]`);
  const to = f.locator(`.stack[data-list="${list}"]`);
  const a = await card.boundingBox();
  const b = await to.boundingBox();
  const from = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
  const end = { x: b.x + b.width / 2, y: b.y + 70 + a.height / 2 };
  await movie.glide(page, from);
  await page.waitForTimeout(250);
  await page.evaluate(([x, y]) => window.__movieCursor && window.__movieCursor(x, y, true), [from.x, from.y]);
  await page.mouse.down();
  const ms = 1200;
  const begun = Date.now();
  for (let t = 0; t < 1;) {
    t = Math.min(1, (Date.now() - begun) / ms);
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    const x = from.x + (end.x - from.x) * e;
    const y = from.y + (end.y - from.y) * e;
    await page.mouse.move(x, y);
    await page.evaluate(([cx, cy]) => window.__movieCursor && window.__movieCursor(cx, cy), [x, y]);
  }
  await page.mouse.up();
  page.movieMouse = end;
  await page.waitForFunction(([c, l]) => window.stage.lastMove && window.stage.lastMove.card === c && window.stage.lastMove.list === l, [title, list], { timeout: 5000 })
    .catch(() => log(`the card ${title} did not land in ${list}`));
}

async function wouter(page) {
  await movie.step('login', page, async () => {
    await signIn(page, 'wouter', 'login.start');
    await onStage(page, 'dashboard');
    const wp = frame(page, 'dashboard').locator(`[data-wp="${WP}"]`);
    await rest(page, wp);
    await cardAt(page, 'login.home', wp);
    movie.poster(page);
  });
  await movie.step('mail', page, async () => {
    // A card goes before the click that changes the screen: its leader would point at nothing.
    await movie.uncard(page);
    await frame(page, 'dashboard').getByText('Open the inbox', { exact: true }).first().click();
    await onStage(page, 'inbox');
    await movie.look(page, 600);
    const row = frame(page, 'inbox').locator('li[data-thread]');
    await cardAt(page, 'mail.new', row, 1500);
    await movie.uncard(page);
    await row.locator('a').first().click();
    await onStage(page, 'thread');
    await movie.look(page, 600);
    const last = frame(page, 'thread').locator('[data-last]').first();
    await rest(page, last);
    await cardAt(page, 'mail.read', last);
  });
  await movie.step('link', page, async () => {
    const button = frame(page, 'thread').getByRole('button', { name: 'Link to work package', exact: true });
    await cardAt(page, 'link.open', button, 1500);
    await movie.read(page, 0.6);
    await button.click();
    await onStage(page, 'link');
    await movie.look(page, 600);
    const f = frame(page, 'link');
    const input = f.locator('input[data-picker]');
    await input.click();
    await input.pressSequentially(SEED.query, { delay: 80 });
    const hit = f.locator(`[data-wp="${WP}"]`);
    await hit.waitFor({ state: 'visible', timeout: 5000 });
    await cardAt(page, 'link.pick', hit, 1500);
    await movie.read(page, 0.6);
    await hit.click();
    await movie.pause(page, 500);
    await movie.uncard(page);
    await f.getByRole('button', { name: 'Link', exact: true }).click();
    await onStage(page, 'linked');
    await movie.look(page, 800);
    const panel = frame(page, 'linked').locator('aside').filter({ hasText: SEED.workPackage }).last();
    await rest(page, panel);
    await cardAt(page, 'link.done', panel);
  });
  await movie.step('deck', page, async () => {
    const f = frame(page, 'linked');
    await f.getByRole('button', { name: 'More actions for this message' }).last().click();
    const item = f.locator('[data-stage-menu="message"] [role="menuitem"]').filter({ hasText: 'New Deck card from this mail' });
    await item.waitFor({ state: 'visible', timeout: 5000 });
    await cardAt(page, 'deck.create', item, 1500);
    await movie.uncard(page);
    await item.click();
    await onStage(page, 'deckcard');
    // The panel with the title, the board and the two links: the viewer reads it before Create.
    // The thread is the linked state's (stage.js), so nothing scrolls first.
    await movie.look(page, 2000);
    await frame(page, 'deckcard').getByRole('button', { name: 'Create card', exact: true }).click();
    await onStage(page, 'linked');
    await movie.look(page, 1200);
    await movie.uncard(page);
    await fromAppsMenu(page, 'linked', 'Deck', 'deck');
    const d = frame(page, 'deck');
    await d.locator(`.dcard[data-card="${SEED.card}"]`).click();
    const linked = d.locator('.modal .linked');
    await linked.waitFor({ state: 'visible', timeout: 5000 });
    await rest(page, linked);
    await cardAt(page, 'deck.card', linked);
  });
}

async function jesse(page) {
  await movie.step('op', page, async () => {
    // Jesse's half starts on OpenProject's work packages: he signed in before his shot (see below).
    await movie.card(page, 'op.open', 1500);
    await movie.read(page, 0.6);
    await frame(page, 'workpackages').locator(`[data-wp="${WP}"]`).getByText(`#${WP}`, { exact: true }).first().click();
    await onStage(page, 'workpackage');
    await movie.look(page, 600);
    const group = frame(page, 'workpackage').locator('.attributes-group--nextcloud');
    await rest(page, group);
    await cardAt(page, 'op.linked', group, { hold: 3500 });
  });
  await movie.step('move', page, async () => {
    await movie.uncard(page);
    await fromAppsMenu(page, 'workpackage', 'Deck', 'deck');
    const done = frame(page, 'deck').locator(`.stack[data-list="${SEED.done}"]`);
    await cardAt(page, 'deck.move', done, 1200);
    await movie.read(page, 0.6);
    await drag(page, 'deck', SEED.card, SEED.done);
    await movie.look(page, 1200);
  });
  await movie.step('reflect', page, async () => {
    await movie.uncard(page);
    await fromAppsMenu(page, 'deck', 'Work packages', 'reflected');
    const row = frame(page, 'reflected').locator('.attributes-group--nextcloud dt:text-is("Deck") + dd');
    await rest(page, row);
    await cardAt(page, 'op.reflect', row);
    await movie.look(page, 800);
  });
}

(async () => {
  const w = await movie.actor('wouter');
  await movie.shot('wouter', () => wouter(w));
  const j = await movie.actor('jesse');
  // Jesse signs in outside his shot, so his login and the load after it stay off camera: the
  // viewer goes from Wouter's Deck card straight to OpenProject's work packages.
  await signIn(j, 'jesse');
  await onStage(j, 'workpackages');
  await movie.shot('jesse', () => jesse(j));
  await movie.finish();
})().catch(async (e) => {
  log('stopped:', e.message.split('\n')[0]);
  await movie.snapshot('stopped');
  process.exit(1);
});
