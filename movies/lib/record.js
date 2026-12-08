// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The shared recorder of the demo movies. A movie's movie.js holds only its
// scenes; this file opens a browser window per actor, records each window as
// its own clip, keeps the marks (the stretches of each clip the movie is cut
// from) and the cards (every caption shown, with its clip time, so cut.js can
// lay a click under it and keep its reading time whole), the keeps (pauses
// the cut must not shorten) and writes them to marks.json for cut.js.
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

// The viewer's mouse pointer. Headless Chrome draws none, so the page draws
// one; the recorder moves it (window.__movieCursor) before every click, also
// over iframes such as Euro-Office, which see no mousemove of the top page.
const CURSOR = `
(() => {
  const KEY = 'movie-cursor';
  let at = null;
  try { at = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
  const el = () => {
    let c = document.getElementById(KEY);
    if (!c && document.body) {
      c = document.createElement('div');
      c.id = KEY;
      c.style.cssText = 'position:fixed;left:0;top:0;width:28px;height:28px;z-index:2147483647;pointer-events:none;will-change:transform;display:none';
      c.innerHTML = '<svg width="28" height="28" viewBox="0 0 28 28"><path d="M5 3 L5 22 L10 17.5 L13.5 25 L17 23.5 L13.5 16 L20 16 Z" fill="#fff" stroke="#1d1d1b" stroke-width="1.6" stroke-linejoin="round"/></svg>'
        + '<span style="position:absolute;left:-13px;top:-13px;width:36px;height:36px;border-radius:50%;background:rgba(245,130,32,.45);transform:scale(0);opacity:0;transition:transform .25s ease-out,opacity .35s ease-out"></span>';
      document.body.appendChild(c);
    }
    return c;
  };
  window.__movieCursor = (x, y, press) => {
    const c = el();
    if (!c) return;
    at = { x, y };
    try { sessionStorage.setItem(KEY, JSON.stringify(at)); } catch (e) {}
    c.style.display = 'block';
    c.style.transform = 'translate(' + (x - 5) + 'px,' + (y - 3) + 'px)';
    if (press) {
      const ring = c.querySelector('span');
      ring.style.transition = 'none';
      ring.style.transform = 'scale(.3)';
      ring.style.opacity = '1';
      ring.getBoundingClientRect();
      ring.style.transition = '';
      ring.style.transform = 'scale(1)';
      ring.style.opacity = '0';
    }
  };
  const restore = () => { if (at) window.__movieCursor(at.x, at.y); };
  if (document.body) restore(); else document.addEventListener('DOMContentLoaded', restore);
})();
`;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// The film bible's pacing without a voice: a line stays fully readable for
// 1 s plus 0.35 s per word, at least 2 s, after its entrance.
// Escapes text for use inside a regular expression.
const escapeRe = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const readingMs = (text) => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2000, 1000 + 350 * words);
};

// What a page shows while it is still loading. Only what is in view counts:
// a widget below the fold may keep its skeleton until it is scrolled to.
//   Nextcloud: the loading icons.
//   nextcloud-vue: CnWidgetPlaceholder (.cn-widget-placeholder, aria-hidden,
//     so no aria-busy when a list waits in it: CnDataTable's
//     .cn-table-loading--placeholder), CnWidgetWrapper's aria-busy card,
//     CnDetailGridCell's aria-busy cell, the BEM __loading / --loading states
//     and CnObjectDataWidget's __skeleton bar.
//   LaunchPad: the server's first-paint shell #launchpad-first-paint (grey
//     frames under "Loading widgets"), gone once the grid has laid out.
//   Anything else: an indeterminate progress bar (no aria-valuenow).
const BUSY = [
  '[class*=skeleton]', '[class*=shimmer]', '.cn-widget-placeholder', '.cn-table-loading', '.cn-app-loading',
  '[class*="__loading"]', '[class*="--loading"]',
  '.icon-loading', '.icon-loading-small', '.icon-loading-dark', '.loading-icon',
  '#launchpad-first-paint', '[aria-busy=true]', '[role=progressbar]:not([aria-valuenow])',
].join(', ');
// A status line that says the page is loading (LaunchPad's "Widgets worden
// geladen" / "Nog 3 widgets worden geladen", "Loading widgets" / "Still
// loading 3 widgets"); "could not be loaded" is an error, not a wait.
const BUSY_STATUS = '[role=status], [aria-live=polite], [aria-live=assertive], .empty-content, [class*=empty-content]';
const BUSY_TEXT = '\\b(loading|laden|wordt geladen|worden geladen)\\b';
const NOT_BUSY_TEXT = '\\b(niet|not|failed|mislukt)\\b';
// How long the page has to stay without a loading sign, so a panel that
// starts its request just after the network went quiet is still waited for.
const CALM_MS = 600;
// The longest ready() waits for the loading signs to go.
const BUSY_CAP_MS = 20000;

// In the page (window.movieBusy): the first loading sign in view, described
// for the log, or '' when there is none.
function loadingSign(b) {
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight)) return false;
    if (el.checkVisibility) return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const css = getComputedStyle(el);
    return css.visibility !== 'hidden' && css.display !== 'none' && +css.opacity > 0;
  };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  const mark = [...document.querySelectorAll(b.sel)].find(shown);
  if (mark) return name(mark);
  const busy = new RegExp(b.text, 'i');
  const not = new RegExp(b.not, 'i');
  const line = [...document.querySelectorAll(b.status)].find((el) => {
    const text = el.textContent || '';
    const r = el.getBoundingClientRect();
    // A visually hidden announcer (1 px) is for screen readers, not the camera.
    return r.width > 2 && r.height > 2 && busy.test(text) && !not.test(text) && shown(el);
  });
  return line ? `${name(line)} "${line.textContent.trim().slice(0, 60)}"` : '';
}
const LOADING_SIGN = `window.movieBusy = ${loadingSign.toString()};`;

class Movie {
  constructor(dir) {
    this.dir = dir;
    this.name = path.basename(dir);
    this.config = JSON.parse(fs.readFileSync(path.join(dir, 'movie.json'), 'utf8'));
    this.lang = process.env.MOVIE_LANG || this.config.language;
    // The window size: movie.json's "size" ({ width, height }) for a movie whose screens are
    // drawn at another size (the Northwind stage's boards are 1440 x 900), else 1600 x 900.
    // The cut fits a clip of another size into the frame, on the Conduction blue.
    this.size = this.config.size ? { width: +this.config.size.width, height: +this.config.size.height } : SIZE;
    this.base = (process.env.MOVIE_BASE || this.config.url).replace(/\/$/, '');
    this.out = process.env.MOVIE_OUT || path.join(dir, '..', '..', 'out', 'movies', this.name);
    fs.mkdirSync(path.join(this.out, 'clips'), { recursive: true });
    const captions = path.join(dir, `captions.${this.lang}.json`);
    this.captions = JSON.parse(fs.readFileSync(fs.existsSync(captions) ? captions : path.join(dir, `captions.${this.config.language}.json`), 'utf8'));
    this.marks = [];
    this.cards = [];
    this.posterAt = null;
    this.keeps = [];
    this.gaps = {};
    this.readUntil = {};
    this.clickedAt = {};
    this.readFrom = {};
    this.actors = {};
    this.log = log;
    this.perf = { steps: [], slow: [] };
    this.currentStep = '';
  }

  // Opens a window for one of movie.json's actors and starts its clip.
  async actor(who) {
    if (!this.browser) this.browser = await chromium.launch();
    const person = this.config.actors[who];
    if (!person) throw new Error(`movie.json has no actor ${who}`);
    const context = await this.browser.newContext({
      viewport: this.size,
      locale: this.config.locale || 'nl-NL',
      recordVideo: { dir: path.join(this.out, 'clips'), size: this.size },
      permissions: ['notifications'],
    });
    await context.addInitScript(fs.existsSync(CARD) ? { path: CARD } : { content: FALLBACK_CARD });
    await context.addInitScript({ content: BROWSER_NOTIFICATION });
    await context.addInitScript({ content: LOADING_SIGN });
    await context.addInitScript({ content: CURSOR });
    const page = await context.newPage();
    page.movieWho = who;
    page.movieMouse = { x: this.size.width / 2, y: this.size.height / 2 };
    this.glideClicks(page);
    // A refused API call is logged with its status, so a step that silently did nothing shows why.
    page.on('response', (response) => {
      if (response.status() < 400 || !/\/(api|ocs)\//.test(response.url())) return;
      const url = new URL(response.url());
      log(`${who}: ${response.status()} ${response.request().method()} ${url.pathname}`);
    });
    // Every request slower than half a second goes into perf.json, with the step it fell in.
    page.on('requestfinished', (request) => {
      const t = request.timing();
      const ms = Math.round(t.responseEnd);
      if (ms < 500) return;
      const url = new URL(request.url());
      this.perf.slow.push({ who, step: this.currentStep, ms, method: request.method(), path: url.pathname + (url.search.length > 80 ? url.search.slice(0, 80) + '...' : url.search) });
    });
    // Every app request that fails (status 400 or higher) goes into perf.json and
    // the log, with the start of its answer: a click that "did not take" then
    // says why in the run's own artifacts.
    page.on('response', async (response) => {
      if (response.status() < 400) return;
      const url = new URL(response.url());
      if (!/\/(apps|ocs|remote\.php)\//.test(url.pathname)) return;
      const body = await response.text().catch(() => '');
      const entry = { who, step: this.currentStep, status: response.status(), method: response.request().method(), path: url.pathname, body: body.slice(0, 400) };
      (this.perf.failed ||= []).push(entry);
      log(`request failed ${entry.status} ${entry.method} ${entry.path} ${entry.body.replace(/\s+/g, ' ').slice(0, 200)}`);
    });
    // Errors the page logs itself (an app's catch block), in the log too.
    page.on('console', (message) => {
      if (message.type() === 'error') log(`console error (${who}) ${message.text().replace(/\s+/g, ' ').slice(0, 300)}`);
    });
    this.actors[who] = { who, person, context, page, started: performance.now() };
    return page;
  }

  // Shows a browser notification on the page as the system draws one: headless
  // Chrome paints no system notifications, so the movie draws the app's own
  // title and text. Also used when the app sends a real Web Notification.
  async notify(page, { title, body = '' }) {
    await page.evaluate(([t, b]) => window.__movieNotify && window.__movieNotify(t, b), [title, body]);
    await this.look(page, readingMs(`${title} ${body}`) + 400);
  }

  // The newest Nextcloud notification of a user whose subject matches, from the
  // notifications API: what the app itself would put in a browser notification.
  async lastNotification(user, password, match) {
    const auth = 'Basic ' + Buffer.from(`${user}:${password}`).toString('base64');
    const res = await fetch(`${this.base}/ocs/v2.php/apps/notifications/api/v2/notifications?format=json`, { headers: { Authorization: auth, 'OCS-APIRequest': 'true' } });
    const list = (await res.json()).ocs?.data || [];
    return list.find((n) => match.test(`${n.subject} ${n.message}`)) || null;
  }

  // Makes every click on page visible, and every typed field: the pointer
  // glides to the target, rests a moment, presses with a pulse, and the cut
  // after a click (see ready) starts only once the press has been seen.
  glideClicks(page) {
    page.movie = this;
    page.click = (selector, opts) => page.locator(selector).first().click(opts);
    const proto = Object.getPrototypeOf(page.locator('body'));
    if (proto.movieGlides) return;
    proto.movieGlides = true;
    // Glides to the locator's centre and presses there; false when it has no box.
    const approach = async (locator, top) => {
      await locator.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
      const box = await locator.boundingBox({ timeout: 1000 }).catch(() => null);
      if (!box) return false;
      const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await top.movie.glide(top, to);
      await top.waitForTimeout(150);
      await top.evaluate(([x, y]) => window.__movieCursor && window.__movieCursor(x, y, true), [to.x, to.y]).catch(() => {});
      return true;
    };
    for (const name of ['click', 'fill', 'pressSequentially']) {
      const original = proto[name];
      proto[name] = async function (...args) {
        const top = this.page();
        const opts = (name === 'click' ? args[0] : args[1]) || {};
        if (!top.movie || opts.trial || !(await this.count().catch(() => 0))) return original.apply(this, args);
        const seen = await approach(this, top);
        const result = await original.apply(this, args);
        if (seen && name === 'click') {
          top.movie.clickedAt[top.movieWho] = top.movie.clock(top.movieWho);
          await top.waitForTimeout(200);
          // Loading after a plain click (a tab, a row) is cut out as well.
          if (!top.movie.inReady && await top.movie.loading(top)) await top.movie.settleLoading(top);
        }
        return result;
      };
    }
  }

  // Moves the drawn pointer (and the real mouse, for hover states) to `to` in
  // 0.6 to 0.9 s, eased, slow enough for the viewer to follow.
  async glide(page, to) {
    const from = page.movieMouse;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (distance < 2) return;
    const ms = Math.min(900, 600 + distance / 4);
    const begun = performance.now();
    for (let t = 0; t < 1;) {
      t = Math.min(1, (performance.now() - begun) / ms);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const x = from.x + (to.x - from.x) * e;
      const y = from.y + (to.y - from.y) * e;
      await page.mouse.move(x, y);
      await page.evaluate(([cx, cy]) => window.__movieCursor && window.__movieCursor(cx, cy), [x, y]).catch(() => {});
    }
    page.movieMouse = to;
  }

  // Seconds into the clip of who, on the monotonic clock.
  clock(who) {
    return (performance.now() - this.actors[who].started) / 1000;
  }

  // Records fn as one stretch of who's clip, with a little air on both sides.
  // What ready() waited for off camera is left out, as a cut; a shot that
  // starts by loading starts on the loaded page, not on a glimpse of the last.
  async shot(who, fn) {
    const from = this.clock(who);
    this.gaps[who] = [];
    try {
      return await fn();
    } finally {
      let start = Math.max(0, from - 0.3);
      for (const [g0, g1] of this.gaps[who]) {
        if (g0 - from > 0.8 || start !== Math.max(0, from - 0.3)) this.marks.push({ who, from: start, to: g0 });
        start = g1;
      }
      this.marks.push({ who, from: start, to: this.clock(who) + 0.5 });
      delete this.gaps[who];
    }
  }

  // Runs one scene step; on failure keeps a screenshot next to the clips.
  async step(name, page, fn) {
    log('step', name);
    this.currentStep = name;
    const begun = Date.now();
    try {
      await fn();
      this.perf.steps.push({ step: name, who: page.movieWho, seconds: (Date.now() - begun) / 1000 });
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

  // Shows the card for key on page and holds it for its reading time (see
  // readingMs). A shorter hold lets the scene go on while the card stays; a
  // longer number is cut back to the reading time. { hold: ms } holds longer
  // on purpose, for an action on screen the viewer has to see.
  // The click cue is logged at the moment the card is asked to appear, with
  // the seconds it stays whole in the cut (hold), for cut.js.
  async card(page, key, hold) {
    const card = this.caption(key);
    await this.present(page, key, card, card.text, hold);
  }

  // A lower third that names an actor of movie.json: show({ name, role, icon }).
  async introduce(page, hold) {
    const { name, role, icon } = this.config.actors[page.movieWho];
    await this.present(page, `actor.${page.movieWho}`, { name, role, icon: icon || this.config.icon || 'conduction' }, [name, role].filter(Boolean).join(' '), hold);
    await this.uncard(page);
  }

  // Shows a card after the previous one has been read, and holds it.
  async present(page, key, card, text, hold) {
    const who = page.movieWho;
    await this.read(page);
    const entry = { who, t: +this.clock(who).toFixed(3), key };
    this.cards.push(entry);
    await page.evaluate((c) => window.movieCard && window.movieCard.show(c), card).catch(() => {});
    const reading = readingMs(text);
    const wanted = hold && typeof hold === 'object' ? Math.max(hold.hold, reading) : null;
    const ms = wanted || (hold === undefined ? reading : Math.min(hold, reading));
    // On the monotonic clock: the wall clock of a WSL box can step back a second.
    this.readFrom[who] = performance.now();
    this.readUntil[who] = this.readFrom[who] + (wanted || reading);
    entry.hold = +(this.clock(who) + (wanted || reading) / 1000 - entry.t).toFixed(3);
    await this.pause(page, ms);
  }

  // Waits until the card on page has had share of its reading time.
  async read(page, share = 1) {
    const who = page.movieWho;
    const from = this.readFrom[who] || 0;
    const until = from + share * ((this.readUntil[who] || 0) - from);
    const left = until - performance.now();
    if (left > 0) await page.waitForTimeout(left);
  }

  // Takes the card away once it has been read, e.g. before a dialog button it would cover.
  async uncard(page) {
    await this.read(page);
    await page.evaluate(() => window.movieCard && window.movieCard.hide()).catch(() => {});
  }

  // A pause the cut keeps whole: the viewer has to see what just happened.
  async look(page, ms) {
    const who = page.movieWho;
    const from = this.clock(who);
    await this.pause(page, ms);
    this.keeps.push({ who, from: +from.toFixed(3), to: +this.clock(who).toFixed(3) });
  }

  // Waits off camera until the page is ready: go (a navigation or a click,
  // optional) has run, until (a locator, or an async function) shows, the network is
  // quiet and no skeleton or spinner is in view. Inside a shot the wait is
  // cut out of the movie when it took longer than a moment, so the viewer
  // goes from the click straight to the page.
  // What is still loading on page ('' when nothing is).
  async loading(page) {
    const busy = { sel: BUSY, status: BUSY_STATUS, text: BUSY_TEXT, not: NOT_BUSY_TEXT, calm: CALM_MS };
    return page.evaluate((b) => (window.movieBusy ? window.movieBusy(b) : ''), busy).catch(() => '');
  }

  // Waits out loading that a click started outside ready(), and cuts it.
  async settleLoading(page) {
    this.inReady = true;
    try {
      await this.readyInner(page, { settling: true }, page.movieWho);
    } finally {
      this.inReady = false;
    }
  }

  async ready(page, { go, until, timeout = 30000 } = {}) {
    const who = page.movieWho;
    const nested = this.inReady;
    this.inReady = true;
    try {
      return await this.readyInner(page, { go, until, timeout }, who);
    } finally {
      this.inReady = nested;
    }
  }

  async readyInner(page, { go, until, timeout = 30000, settling = false }, who) {
    // The action starts while the card is still read; the card stays up.
    // Loading after a click is waited out at once, the card staying up.
    if (!settling) await this.read(page, go ? 0.6 : 1);
    const t0 = this.clock(who);
    if (go) await go();
    if (until) await (typeof until === 'function' ? until() : this.appears(until, timeout));
    // A page that is still blank has no loading sign yet: wait for its frame.
    await Promise.resolve().then(() => page.locator('#header, #body-public, #body-login, header, main, [role=main]').first()
      .waitFor({ state: 'visible', timeout: 5000 })).catch(() => {});
    // A frame with an empty content area is still loading too.
    await page.waitForFunction(() => {
      const area = document.querySelector('#app-content, #content-vue, main, [role=main], #content');
      return !area || (area.innerText || '').trim().length > 40;
    }, null, { timeout: 5000, polling: 100 }).catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.evaluate(() => { delete window.movieCalmFrom; }).catch(() => {});
    const busy = { sel: BUSY, status: BUSY_STATUS, text: BUSY_TEXT, not: NOT_BUSY_TEXT, calm: CALM_MS };
    await page.waitForFunction((b) => {
      const now = performance.now();
      if (window.movieBusy(b)) {
        delete window.movieCalmFrom;
        return false;
      }
      if (window.movieCalmFrom === undefined) window.movieCalmFrom = now;
      return now - window.movieCalmFrom >= b.calm;
    }, busy, { timeout: BUSY_CAP_MS, polling: 100 }).catch(async () => {
      const what = await page.evaluate((b) => window.movieBusy(b), busy).catch(() => '');
      log(`still loading after ${BUSY_CAP_MS / 1000} s:`, page.url(), what || '');
    });
    // The last paint after the spinners went.
    await page.waitForTimeout(300);
    const t1 = this.clock(who);
    // The cut starts once the click and the start of the page change were seen.
    // Nor before the card has had its full reading time on screen.
    const readEnd = settling ? 0 : ((this.readUntil[who] || 0) - this.actors[who].started) / 1000;
    const from = Math.max(settling ? t0 : t0 + 0.3, (this.clickedAt[who] || 0) + 0.35, readEnd);
    if (this.gaps[who] && t1 - from > 0.5) this.gaps[who].push([from, t1 - 0.1]);
    // The new screen has a moment before the next card or action.
    if (go) await this.look(page, 600);
  }

  // Opens url off camera (see ready).
  async visit(page, url, opts = {}) {
    await this.ready(page, { ...opts, go: () => page.goto(url) });
  }

  // Opens an app the way a person does: its pin in the top bar, else the apps
  // menu. The url is the last resort, and is logged, because the viewer then
  // sees a jump instead of a step.
  async openApp(page, names, url, opts = {}) {
    const list = [].concat(names);
    const name = new RegExp(`^\\s*(${list.map(escapeRe).join('|')})\\s*$`, 'i');
    await this.linger(page);
    // A full-page editor shows no top bar: back first, as a person would.
    if (!(await page.locator('#header, header').first().isVisible().catch(() => false))) {
      await this.ready(page, { go: () => page.goBack().catch(() => {}) });
    }
    // thematiq's top bar: a pin per app id, the apps menu behind the waffle, a tile per app.
    const app = (String(url).match(/\/apps\/([^/?#]+)/) || [])[1] || '';
    const byId = app ? page.locator(`#header nav.thematiq-app-pins a[data-thematiq-pin="${app}"]`) : null;
    const byName = page.locator('a.thematiq-app-pins__pin, #header nav a, header nav a').filter({ hasText: name });
    const pin = (byId ? byId.or(byName) : byName).first();
    // An editor or viewer over the page hides the top bar: close it first.
    const close = page.locator('#viewer, .viewer, [class*="viewer"], [class*="editor"]').getByRole('button', { name: /^\s*(Sluiten|Close)\s*$/ }).first();
    if (!(await pin.isVisible().catch(() => false)) && (await close.isVisible().catch(() => false))) {
      await this.ready(page, { go: () => close.click() });
    }
    if (await pin.isVisible().catch(() => false)) return this.ready(page, { ...opts, go: () => pin.click() });
    // A link on the page into the app, such as a Today widget's header ('Unread mail').
    if (app) {
      const content = '#app-content, #app-content-vue, main, .or-mail-sidebar, #app-sidebar, #app-sidebar-vue, aside';
      const link = page.locator(content).locator(`a[href*="/apps/${app}/"], a[href$="/apps/${app}"]`).filter({ visible: true }).first();
      if (await link.isVisible().catch(() => false)) return this.ready(page, { ...opts, go: () => link.click() });
    }
    const header = page.locator('#header, header');
    const menu = page.locator('.app-menu__waffle')
      .or(header.getByRole('button', { name: /\b(apps?|menu|applicaties|toepassingen)\b/i }))
      .or(header.locator('button[aria-haspopup], [role=button][aria-haspopup]'))
      .first();
    // Back from a full-page editor the bar draws a moment later: wait for it.
    if (await this.appears(menu, 3000)) {
      await menu.click();
      // A tile's name starts with the app's name and goes on with its description.
      const start = new RegExp(`^\\s*(${list.map(escapeRe).join('|')})(\\s|$)`, 'i');
      const panelId = await menu.getAttribute('aria-controls').catch(() => null);
      const scope = panelId ? page.locator(`[id="${panelId}"]`) : page.locator('body');
      // Tiles and buttons of the menu, never the app's own navigation ('Mail settings').
      const outsideNav = ':not(#app-navigation *):not(#app-navigation-vue *):not(.app-navigation *)';
      const tile = app ? page.locator(`.app-menu__grid a.app-item[href*="/apps/${app}/"]`) : null;
      const byText = scope.locator(`a${outsideNav}, button${outsideNav}, [role=menuitem]${outsideNav}`).filter({ hasText: start, visible: true });
      const find = () => (tile ? tile.filter({ visible: true }).or(byText) : byText).first();
      if (!(await this.appears(find(), 3000))) {
        // The menu's own toggle row first: a page can have a "Meer" button of its
        // own (Decidiq's actions), and .or() takes the first in DOM order.
        const toggleRow = page.locator('.app-menu__grid [data-thematiq-row="toggle"] button').filter({ visible: true }).first();
        const more = (await toggleRow.isVisible().catch(() => false))
          ? toggleRow
          : scope.locator(`.app-menu__grid button, [role=menu] button`).filter({ hasText: /^\s*(More|Meer|Alle apps|All apps)\b/i, visible: true }).first();
        // The menu animates open; a plain click can wait for it forever.
        if (await more.isVisible().catch(() => false)) {
          await more.click({ force: true, timeout: 5000 }).catch(() => log('apps menu: More did not take the click'));
          const state = await more.evaluate((el) => `"${(el.textContent || '').trim()}" expanded=${el.getAttribute('aria-expanded')}`).catch(() => '');
          log(`apps menu: clicked More ${state}`);
        }
        else log(`apps menu: no More toggle to unfold for ${list[0]}`);
      }
      const item = find();
      if (await this.appears(item, 3000)) return this.ready(page, { ...opts, go: () => item.click({ force: true, timeout: 5000 }) });
      const tiles = await page.locator('.app-menu__grid a.app-item').evaluateAll((els) => els
        .map((el) => `${(el.textContent || '').trim().split(/\s+/)[0]}=${el.getAttribute('href')}${el.offsetParent ? '' : ' (hidden)'}`)).catch(() => []);
      if (tiles.length) log(`apps menu has no ${list[0]} (${app}): ${tiles.join(', ')}`);
      // Close the menu before the fallback: Escape, its button, then a click beside it.
      await page.keyboard.press('Escape').catch(() => {});
      if ((await menu.getAttribute('aria-expanded').catch(() => null)) === 'true') await menu.click().catch(() => {});
      // The pointer glides there, so the next glide starts beside the page and not
      // on the waffle: the apps menu opens on hover and would cover what comes next.
      const aside = { x: this.size.width - 20, y: this.size.height - 20 };
      await this.glide(page, aside).catch(() => {});
      await page.mouse.click(aside.x, aside.y).catch(() => {});
      page.movieMouse = aside;
    }
    log(`no visible way to ${list[0]}; opened by url`);
    return this.visit(page, url, opts);
  }

  // Opens what is listed under text on the current page (a dashboard widget,
  // an app's list, a linked card) by clicking it. False when it is not shown.
  async openItem(page, text, opts = {}) {
    const scope = page.locator('#app-content, #app-content-vue, #app-navigation-vue, main, #content, .or-mail-sidebar');
    const item = scope.getByRole('link', { name: text, exact: true })
      .or(scope.getByRole('row', { name: text }))
      .or(scope.getByText(text, { exact: true }))
      .first();
    // A list that is still filling is waited for off camera, and the wait is cut.
    if (!(await item.isVisible().catch(() => false))) {
      this.inReady = true;
      try {
        await this.readyInner(page, { until: item, timeout: opts.wait || 4000, settling: true }, page.movieWho);
      } finally {
        this.inReady = false;
      }
    }
    if (!(await item.isVisible().catch(() => false))) return false;
    await this.linger(page);
    await this.ready(page, { ...opts, go: () => item.click() });
    // A title that is only a heading does not open anything.
    if (opts.until && !(await opts.until.filter({ visible: true }).first().isVisible().catch(() => false))) return false;
    return true;
  }

  // Opens a case as a person does: from where it is listed on the current
  // page (a dashboard widget, a linked card), else from the cases app's own
  // list. The url is the last resort, and is logged. opts.names: other names
  // the case is listed under (its title, where a widget shows no number).
  async openCase(page, title, url, opts = {}) {
    const names = [title, ...(opts.names || [])];
    const openAny = async (o) => {
      for (const name of names) if (await this.openItem(page, name, o)) return true;
      return false;
    };
    // A full-page editor shows no top bar: back, as a person would, often lands on the case.
    const header = page.locator('#header, header').first();
    if (!(await header.isVisible().catch(() => false))) {
      await this.linger(page);
      await this.ready(page, { go: () => page.goBack().catch(() => {}) });
      if (opts.until && (await opts.until.filter({ visible: true }).first().isVisible().catch(() => false))) return;
    }
    if (await openAny(opts)) return;
    if (await this.openFromBell(page, title, opts)) return;
    await this.openApp(page, ['Dossiq', 'Zaken', 'Cases'], `${this.base}/apps/dossiq/`);
    if (await openAny(opts)) return;
    // The list's entry may carry a count ('Alle zaken 12') and may sit in the
    // collapsed 'Mijn werk' group, which only its chevron opens.
    const list = page.getByRole('link', { name: /^\s*(Alle zaken|Mijn zaken|All cases|My cases)\b/i }).first();
    if (!(await list.isVisible().catch(() => false))) {
      const chevron = page.getByTestId('cn-nav-entry-WorkGroup').getByRole('button', { name: /^\s*(Open menu|Menu openen|Collapse menu)\s*$/i }).first();
      if (await chevron.isVisible().catch(() => false)) await chevron.click();
    }
    if (await this.appears(list, 3000)) {
      await this.ready(page, { go: () => list.click() });
      if (await openAny({ ...opts, wait: 8000 })) return;
      // A preset filter (such as the viewer's own team) can hide the case: clear it.
      const clear = page.locator('#app-content, #app-content-vue, main')
        .getByRole('button', { name: /^\s*(Alles wissen|Filters wissen|Wis filters|Clear all|Clear filters)\s*$/i })
        .or(page.locator('#app-content, #app-content-vue, main').getByRole('link', { name: /^\s*(Alles wissen|Filters wissen|Clear all)\s*$/i }))
        .first();
      if (await clear.isVisible().catch(() => false)) {
        await this.ready(page, { go: () => clear.click() });
        if (await openAny({ ...opts, wait: 8000 })) return;
      }
      // Not on the list's first page: the list's own search narrows it down.
      const search = page.locator('#app-content, #app-content-vue, main')
        .locator('input[type=search], input[placeholder*="oek" i], input[placeholder*="earch" i]').first();
      if (await search.isVisible().catch(() => false)) {
        await search.pressSequentially(title, { delay: 45 });
        await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        if (await openAny({ ...opts, wait: 8000 })) return;
      }
    }
    log(`case ${title} not listed; opened by url`);
    await this.visit(page, url, opts);
  }

  // Takes Euro-Office's first-visit tips ('Nieuw: Meerpaginaweergave') and
  // notices out of the editor frame, so no shot shows them.
  async hideEditorTips(editor) {
    if (!editor) return;
    await editor.getByRole('button', { name: /^\s*(OK|Sluiten|Close|Begrepen|Got it)\s*$/ }).first().click({ timeout: 1500 }).catch(() => {});
    // A tip that is only hidden comes back on the next focus; its own button
    // dismisses it for good. Clicked in the page, so no pointer is drawn.
    const dismissed = await editor.evaluate(() => {
      const names = [];
      for (const el of document.querySelectorAll('[class*="tip"] button, [class*="tip"] .btn, [class*="tip"] label, [class*="tip"] a')) {
        if (/^\s*(OK|Sluiten|Close|Begrepen|Got it)\s*$/i.test(el.textContent || '') && el.offsetParent !== null) {
          el.click();
          names.push((el.textContent || '').trim());
        }
      }
      return names;
    }).catch(() => []);
    if (dismissed.length) log(`editor tips dismissed: ${dismissed.join(', ')}`);
    // Euro-Office draws its "New" tips again on the next focus; a style rule
    // keeps them hidden when they come back. Only the tip classes, never the ribbon.
    await editor.evaluate(() => {
      if (document.getElementById('movie-hide-tips')) return;
      const style = document.createElement('style');
      style.id = 'movie-hide-tips';
      style.textContent = '.synch-tip-root, .tip-arrow { display: none !important; }';
      document.head.appendChild(style);
    }).catch(() => {});
    const hidden = await editor.evaluate(() => {
      // Only small floating boxes go; the ribbon, menus and status bar stay.
      const keep = '[id*="toolbar"], [class*="toolbar"], .ribtab, #left-menu, #right-menu, #statusbar, #editor_sdk, #app-title, #viewport';
      const names = [];
      const hide = (el) => {
        if (!el || el.matches(keep) || el.querySelector(keep)) return;
        // Inside the ribbon only a tip itself goes, never a panel or section.
        if (el.closest(keep) && !/tip|balloon/i.test(String(el.className))) return;
        const r = el.getBoundingClientRect();
        if (r.width >= 500 || r.height >= 300) return;
        el.style.setProperty('display', 'none', 'important');
        names.push(`${el.tagName.toLowerCase()}.${String(el.className).trim().split(/\s+/).slice(0, 2).join('.')}`);
      };
      document.querySelectorAll('[class*="tooltip"], [class*="tip-"], [class*="-tip"], [class*="balloon"], [class*="hint"]').forEach((el) => {
        const pos = getComputedStyle(el).position;
        if (pos === 'absolute' || pos === 'fixed') hide(el);
      });
      for (const el of document.querySelectorAll('div, span, label')) {
        if (!/^\s*(Nieuw|New)\b/.test(el.textContent || '') || el.children.length > 3) continue;
        let box = el;
        while (box && box !== document.body && !['absolute', 'fixed'].includes(getComputedStyle(box).position)) box = box.parentElement;
        if (box && box !== document.body) hide(box);
      }
      return names;
    }).catch(() => []);
    log(`editor tips hidden: ${hidden.length ? hidden.join(', ') : 'none'}`);
  }

  // Opens what a notification in the bell is about, by clicking it. False
  // (with the bell closed again) when no notification mentions text.
  async openFromBell(page, text, opts = {}) {
    const bell = page.getByRole('button', { name: /^\s*(Meldingen|Notifications)/i }).or(page.locator('.notifications-button')).first();
    if (!(await bell.isVisible().catch(() => false))) return false;
    await this.linger(page);
    await bell.click();
    const note = page.locator('.notification').filter({ hasText: text }).first();
    if (!(await this.appears(note, 4000))) {
      log(`bell: no notification about ${text}`);
      await page.keyboard.press('Escape').catch(() => {});
      return false;
    }
    // The notification's link (its subject, or an 'Open' action), not its text.
    const link = note.locator('a[href]').filter({ hasText: text })
      .or(note.locator('a[href].notification-subject, a[href].full-subject-link'))
      .or(note.getByRole('link', { name: /^\s*(Openen|Open|Bekijken|View)\s*$/i }))
      .or(note.locator('a[href]'))
      .first();
    const target = (await link.count()) ? link : note;
    const before = page.url();
    await this.ready(page, { ...opts, go: () => target.click() });
    // Arrived when the page moved on; the bell may stay open over it.
    const moved = page.url() !== before;
    if (await note.isVisible().catch(() => false)) await page.keyboard.press('Escape').catch(() => {});
    const arrived = !opts.until || (await opts.until.filter({ visible: true }).first().isVisible().catch(() => false));
    log(`bell: clicked ${(await link.count()) ? 'its link' : 'the notification'}; moved=${moved} (${new URL(page.url()).pathname}) arrived=${arrived}`);
    return moved && arrived;
  }

  // Gives the screen the viewer is on a moment before the pointer leaves it,
  // after the card on it has been read.
  async linger(page, ms = 800) {
    await this.read(page);
    await this.look(page, ms);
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

  // Types into the login form at viewer speed; the page after it loads off
  // camera (see ready).
  async login(page, user, password) {
    await page.locator('#user').pressSequentially(user, { delay: 40 });
    await page.locator('#password').pressSequentially(password, { delay: 30 });
    await this.ready(page, {
      go: () => Promise.all([
        page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 60000 }),
        page.click('button[type=submit]'),
      ]),
    });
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
      movie: this.name, app: this.config.app, opening: this.config.opening, closing: this.config.closing,
      lang: this.lang, size: this.size, clips, marks: this.marks, cards: this.cards, keeps: this.keeps, poster: this.posterAt,
    }, null, 1));
    log('marks', this.marks.length, 'cards', this.cards.length, 'written to', file);
    this.perf.slow.sort((a, b) => b.ms - a.ms);
    fs.writeFileSync(path.join(this.out, 'perf.json'), JSON.stringify(this.perf, null, 1));
    log('perf', this.perf.slow.length, 'requests over 500 ms; slowest', this.perf.slow.slice(0, 5).map((r) => `${r.ms} ms ${r.method} ${r.path}`).join(' | '));
    return file;
  }

  // On a failed run: a screenshot of every window, so the run can be read back.
  async snapshot(label) {
    for (const a of Object.values(this.actors)) {
      await a.page.screenshot({ path: path.join(this.out, `${label}-${a.who}.png`) }).catch(() => {});
    }
  }
}

module.exports = { Movie, SIZE, log, readingMs };
