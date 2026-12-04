// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The shared recorder of the demo movies. A movie's movie.js holds only its
// scenes; this file opens a browser window per actor, records each window as
// its own clip, keeps the marks (the stretches of each clip the movie is cut
// from) and the cards (every caption shown, with its clip time, so cut.js can
// lay a click under it), and writes them to marks.json for cut.js.
//
//   const { Movie } = require('../lib/record');
//   const movie = new Movie(__dirname);
//   const sanne = await movie.actor('sanne');
//   await movie.shot('sanne', async () => { await movie.card(sanne, 'login.start'); });
//   await movie.finish();
//
// Environment: MOVIE_OUT (where clips and marks go, default out/movies/<name>
// in the repo), MOVIE_LANG (captions.<lang>.json, default movie.json's
// language), MOVIE_BASE (the demo's address, default movie.json's url), and
// whatever prep.sh printed (CASE_ID=..., read by the scenes).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// Every movie is recorded at the size it is cut at.
const SIZE = { width: 1600, height: 900 };
const CARD = path.join(__dirname, 'card.js');

// The branded caption card (card.js) when it is there;
// until then a plain caption bar with the same show() and hide().
const FALLBACK_CARD = `(() => {
  if (window.movieCard) return;
  const bar = () => {
    let el = document.getElementById('movie-caption');
    if (!el && document.body) {
      el = document.createElement('div');
      el.id = 'movie-caption';
      el.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;'
        + 'max-width:1200px;padding:14px 26px;border-radius:10px;background:rgba(33,70,139,.94);color:#fff;'
        + 'font:600 24px/1.35 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.25);text-align:center;pointer-events:none';
      document.body.appendChild(el);
    }
    return el;
  };
  window.movieCard = {
    show({ text, name, role }) { const el = bar(); if (el) { el.textContent = text || [name, role].filter(Boolean).join(', '); el.style.display = ''; } },
    hide() { const el = document.getElementById('movie-caption'); if (el) el.style.display = 'none'; },
  };
})();`;

// A system-style notification at the top right of the page. window.Notification
// is replaced so a real Web Notification from the app is drawn the same way.
const BROWSER_NOTIFICATION = `
(() => {
  function show(title, body) {
    const mount = () => {
      const old = document.getElementById('movie-browser-notification');
      if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'movie-browser-notification';
      box.setAttribute('role', 'status');
      box.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483646;width:360px;background:#fff;color:#1f1f1f;border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.28);font:14px/1.4 system-ui,sans-serif;padding:14px 16px;display:flex;gap:12px;pointer-events:none;transform:translateX(420px);transition:transform .35s cubic-bezier(.2,0,0,1)';
      const icon = document.createElement('img');
      icon.src = location.origin + '/index.php/apps/theming/favicon';
      icon.style.cssText = 'width:36px;height:36px;border-radius:6px;flex:none';
      const text = document.createElement('div');
      const site = document.createElement('div');
      site.textContent = 'Nextcloud \u00b7 ' + location.host;
      site.style.cssText = 'font-size:12px;color:#5f6368;margin-bottom:2px';
      const t = document.createElement('div');
      t.textContent = title;
      t.style.cssText = 'font-weight:600';
      const b = document.createElement('div');
      b.textContent = body || '';
      b.style.cssText = 'color:#3c4043';
      text.append(site, t, b);
      box.append(icon, text);
      document.documentElement.appendChild(box);
      requestAnimationFrame(() => requestAnimationFrame(() => { box.style.transform = 'translateX(0)'; }));
      setTimeout(() => { box.style.transform = 'translateX(420px)'; setTimeout(() => box.remove(), 400); }, 5000);
    };
    if (document.documentElement) mount(); else addEventListener('DOMContentLoaded', mount);
  }
  window.__movieNotify = show;
  class MovieNotification {
    constructor(title, options = {}) { show(title, options.body); this.title = title; }
    close() {}
    addEventListener() {}
    static requestPermission(cb) { if (cb) cb('granted'); return Promise.resolve('granted'); }
  }
  MovieNotification.permission = 'granted';
  window.Notification = MovieNotification;
})();
`;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

class Movie {
  constructor(dir) {
    this.dir = dir;
    this.name = path.basename(dir);
    this.config = JSON.parse(fs.readFileSync(path.join(dir, 'movie.json'), 'utf8'));
    this.lang = process.env.MOVIE_LANG || this.config.language;
    this.base = (process.env.MOVIE_BASE || this.config.url).replace(/\/$/, '');
    this.out = process.env.MOVIE_OUT || path.join(dir, '..', '..', 'out', 'movies', this.name);
    fs.mkdirSync(path.join(this.out, 'clips'), { recursive: true });
    const captions = path.join(dir, `captions.${this.lang}.json`);
    this.captions = JSON.parse(fs.readFileSync(fs.existsSync(captions) ? captions : path.join(dir, `captions.${this.config.language}.json`), 'utf8'));
    this.marks = [];
    this.cards = [];
    this.posterAt = null;
    this.actors = {};
    this.log = log;
  }

  // Opens a window for one of movie.json's actors and starts its clip.
  async actor(who) {
    if (!this.browser) this.browser = await chromium.launch();
    const person = this.config.actors[who];
    if (!person) throw new Error(`movie.json has no actor ${who}`);
    const context = await this.browser.newContext({
      viewport: SIZE,
      locale: this.config.locale || 'nl-NL',
      recordVideo: { dir: path.join(this.out, 'clips'), size: SIZE },
      permissions: ['notifications'],
    });
    await context.addInitScript(fs.existsSync(CARD) ? { path: CARD } : { content: FALLBACK_CARD });
    await context.addInitScript({ content: BROWSER_NOTIFICATION });
    const page = await context.newPage();
    page.movieWho = who;
    this.actors[who] = { who, person, context, page, started: Date.now() };
    return page;
  }

  // Shows a browser notification on the page as the system draws one: headless
  // Chrome paints no system notifications, so the movie draws the app's own
  // title and text. Also used when the app sends a real Web Notification.
  async notify(page, { title, body = '' }) {
    await page.evaluate(([t, b]) => window.__movieNotify && window.__movieNotify(t, b), [title, body]);
    await this.pause(page, 5500);
  }

  // The newest Nextcloud notification of a user whose subject matches, from the
  // notifications API: what the app itself would put in a browser notification.
  async lastNotification(user, password, match) {
    const auth = 'Basic ' + Buffer.from(`${user}:${password}`).toString('base64');
    const res = await fetch(`${this.base}/ocs/v2.php/apps/notifications/api/v2/notifications?format=json`, { headers: { Authorization: auth, 'OCS-APIRequest': 'true' } });
    const list = (await res.json()).ocs?.data || [];
    return list.find((n) => match.test(`${n.subject} ${n.message}`)) || null;
  }

  // Seconds into the clip of who.
  clock(who) {
    return (Date.now() - this.actors[who].started) / 1000;
  }

  // Records fn as one stretch of who's clip, with a little air on both sides.
  async shot(who, fn) {
    const from = this.clock(who);
    try {
      return await fn();
    } finally {
      this.marks.push({ who, from: Math.max(0, from - 0.3), to: this.clock(who) + 0.5 });
    }
  }

  // Runs one scene step; on failure keeps a screenshot next to the clips.
  async step(name, page, fn) {
    log('step', name);
    try {
      await fn();
    } catch (e) {
      log('FAILED', name, e.message.split('\n')[0]);
      await page.screenshot({ path: path.join(this.out, `failed-${name}.png`) }).catch(() => {});
      throw e;
    }
  }

  // The caption for a key such as "login.start": a string, or { text, icon, target }.
  // The icon is one of card.js's names (movieCard.icons): a caption icon such as
  // 'mail' or 'link', an app glyph, or 'conduction'.
  caption(key) {
    const value = key.split('.').reduce((o, k) => (o == null ? o : o[k]), this.captions);
    if (value == null) throw new Error(`no caption ${key} in captions.${this.lang}.json`);
    const card = typeof value === 'string' ? { text: value } : value;
    // The icon: the caption's own, else movie.json's icon for the scene (the
    // part of the key before the dot), else the movie's, else Conduction's.
    const scene = key.split('.')[0];
    const icon = card.icon || (this.config.icons || {})[scene] || this.config.icon || 'conduction';
    // Ruben's pick (variant C): the card bottom left, with an elbow line to
    // its target when the caption names one.
    return { place: 'bottom-left', route: 'elbow', ...card, icon };
  }

  // Shows the card for key on page and holds it for hold ms. The click cue
  // is logged at the moment the card is asked to appear.
  async card(page, key, hold = 2500) {
    const card = this.caption(key);
    const who = page.movieWho;
    this.cards.push({ who, t: +this.clock(who).toFixed(3), key });
    await page.evaluate((c) => window.movieCard && window.movieCard.show(c), card).catch(() => {});
    await this.pause(page, hold);
  }

  // A lower third that names an actor of movie.json: show({ name, role, icon }).
  async introduce(page, hold = 3000) {
    const { name, role, icon } = this.config.actors[page.movieWho];
    const who = page.movieWho;
    this.cards.push({ who, t: +this.clock(who).toFixed(3), key: `actor.${who}` });
    await page.evaluate((c) => window.movieCard && window.movieCard.show(c), { name, role, icon: icon || this.config.icon || 'conduction' }).catch(() => {});
    await this.pause(page, hold);
    await this.uncard(page);
  }

  // Takes the card away, e.g. before a dialog button it would cover.
  async uncard(page) {
    await page.evaluate(() => window.movieCard && window.movieCard.hide()).catch(() => {});
  }

  // A pause for the viewer, not for the app.
  async pause(page, ms) {
    await page.waitForTimeout(ms);
  }

  // Waits until the page has settled (no requests for a moment), at most
  // max ms (Nextcloud polls, so it may never be fully idle), then holds air ms.
  async settle(page, max = 8000, air = 1000) {
    await page.waitForLoadState('networkidle', { timeout: max }).catch(() => {});
    await page.waitForTimeout(air);
  }

  // Waits for a locator to show, up to timeout ms; true when it did.
  async appears(locator, timeout = 30000) {
    return locator.first().waitFor({ timeout }).then(() => true, () => false);
  }

  // Types into the login form at viewer speed and waits until past /login.
  async login(page, user, password) {
    await page.locator('#user').pressSequentially(user, { delay: 40 });
    await page.locator('#password').pressSequentially(password, { delay: 30 });
    await Promise.all([
      page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 60000 }),
      page.click('button[type=submit]'),
    ]);
  }

  // Marks this moment of the page's clip as the movie's poster frame.
  poster(page) {
    this.posterAt = { who: page.movieWho, t: +this.clock(page.movieWho).toFixed(3) };
  }

  // Closes every window and writes marks.json for cut.js.
  async finish() {
    const clips = {};
    for (const a of Object.values(this.actors)) await a.context.close();
    for (const a of Object.values(this.actors)) clips[a.who] = await a.page.video().path();
    if (this.browser) await this.browser.close();
    const file = path.join(this.out, 'marks.json');
    fs.writeFileSync(file, JSON.stringify({
      movie: this.name, app: this.config.app, lang: this.lang, size: SIZE, clips, marks: this.marks, cards: this.cards, poster: this.posterAt,
    }, null, 1));
    log('marks', this.marks.length, 'cards', this.cards.length, 'written to', file);
    return file;
  }

  // On a failed run: a screenshot of every window, so the run can be read back.
  async snapshot(label) {
    for (const a of Object.values(this.actors)) {
      await a.page.screenshot({ path: path.join(this.out, `${label}-${a.who}.png`) }).catch(() => {});
    }
  }
}

module.exports = { Movie, SIZE, log };
