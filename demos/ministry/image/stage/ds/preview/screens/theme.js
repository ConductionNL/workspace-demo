/* ============================================================
   Screens theme runtime
   ------------------------------------------------------------
   Loaded by every board document (boards/<Name>.html links
   ../theme.js) and by the gallery pages in preview/screens/.

   1. Picks the design system: ?ds= in the URL, else the last
      choice in localStorage ("screens.ds"), else the default
      from design-systems.json ("conduction").
   2. Fetches design-systems.json next to this script.
   3. Sets every --sc-* variable on :root, loads the system's
      Google Fonts and sets --sc-font / --sc-font-heading.
   4. Swaps the src of every <img data-sc-logo="logo|logo-wit|
      emblem|emblem-grijs"> to that system's logo file.
   5. Writes the system's orgName into every [data-sc-org]
      element (the organisation line beside the app name) and
      in place of boardOrg (the organisation the boards are
      drawn for) wherever a board's text nodes and title,
      aria-label and alt attributes name it, also inside a
      sentence. A system with a `place` also replaces
      boardPlace (the board's place name, "Zuiddrecht") as a
      whole word, except inside another system's orgName
      ("Zuiddrecht College"); a system without one keeps the
      drawn place. URLs and src paths are left alone. Then
      puts its headerStyle ("default" when it names none) on
      <html data-sc-header>, which screens.css reads for the
      header variants, such as the caption header, and its look
      ("default" when it names none) on <html data-sc-look>,
      which screens.css reads for an element layer such as
      NL Design System's squared controls and underlined links,
      and its shape ("default" when it names none) on
      <html data-sc-shape>; "square" squares every rounded
      element except circles and pills. ?look= in the URL puts
      that look on <html data-sc-look> in place of the system's
      ("rijk" for the rijkshuisstijl set in a demo movie) and
      leaves the shape at "default": a look that is asked for owns
      the corners through the radius tokens screens.css sets.

   Boards only use the variables for the Zuiddrecht set, where
   build.py replaced the colour literals with var(--sc-role,
   literal). School boards carry no variables, so the theme
   has no effect on them.

   API: window.screensTheme.set(id), .get(), .ready (Promise
   resolving to the parsed design-systems.json), .drawn(node)
   and .drawn(el, attr) (the drawn text of a node or attribute
   step 5 writes, else null), .localise(text, dict) (that
   step's replacement on any string; dict is the board's
   catalogue, whose translation of boardOrg is a spelling of the
   organisation too), and a "screens-theme" event on window
   after every change. Its detail carries the text nodes (nodes)
   and attributes (attrs, as {el, attr}) step 5 wrote, so the
   language runtime can translate them again.
   ============================================================ */
(function () {
  'use strict';

  var STORE_KEY = 'screens.ds';
  var script = document.currentScript;
  var base = new URL('.', script ? script.src : window.location.href);
  var dataUrl = new URL('design-systems.json', base);
  var data = null;
  var current = null;
  var currentSys = null;

  function readStore() {
    try { return window.localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function writeStore(id) {
    try { window.localStorage.setItem(STORE_KEY, id); } catch (e) { /* private mode */ }
  }
  function fromQuery(key) {
    try { return new URLSearchParams(window.location.search).get(key || 'ds'); } catch (e) { return null; }
  }

  function fontLink(google) {
    var id = 'sc-font-link';
    var link = document.getElementById(id);
    if (!google) { if (link) link.remove(); return; }
    var href = 'https://fonts.googleapis.com/css2?' + google + '&display=swap';
    if (link && link.getAttribute('href') === href) return;
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  var ATTRS = ['title', 'aria-label', 'alt'];
  /* Text nodes and attributes inside a board (.sc-board) that name
     data.boardOrg or data.boardPlace, with their drawn text (tracked: text
     node -> text, element -> { attr: text }), so a later switch starts from
     the drawn text. Collected on every apply, after swapFooters rebuilt the
     footer's nodes; nodes no longer in the document are dropped. */
  var tracked = new WeakMap();
  var textNodes = [];
  var attrNodes = [];
  var placeRe = null;
  /* Other systems' names around the board place ("Zuiddrecht College"), split
     around it, which the place replacement leaves alone. */
  var keptNames = [];
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function prepareNames() {
    if (!data.boardPlace) return;
    placeRe = new RegExp('(^|[^\\p{L}\\p{N}])(' + reEsc(data.boardPlace) + ')(?![\\p{L}\\p{N}])', 'gu');
    Object.keys(data.systems).forEach(function (id) {
      var name = data.systems[id].orgName || '';
      var at = name.indexOf(data.boardPlace);
      if (at < 0 || name === data.boardOrg) return;
      keptNames.push({ before: name.slice(0, at), after: name.slice(at + data.boardPlace.length) });
    });
  }
  function mentions(s) {
    if (!s) return false;
    if (data.boardOrg && s.indexOf(data.boardOrg) >= 0) return true;
    if (!placeRe) return false;
    placeRe.lastIndex = 0;
    return placeRe.test(s);
  }
  function collect() {
    if (!document.body) return;
    textNodes = textNodes.filter(function (n) { return document.body.contains(n); });
    attrNodes = attrNodes.filter(function (a) { return document.body.contains(a.el); });
    document.querySelectorAll('.sc-board').forEach(function (board) {
      var walker = document.createTreeWalker(board, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        var n = walker.currentNode;
        var p = n.parentNode;
        if (tracked.has(n) || !p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE') continue;
        if (p.closest && p.closest('[data-sc-org]')) continue;
        if (!mentions(n.nodeValue)) continue;
        tracked.set(n, n.nodeValue);
        textNodes.push(n);
      }
      ATTRS.forEach(function (a) {
        board.querySelectorAll('[' + a + ']').forEach(function (el) {
          var seen = tracked.get(el) || {};
          if (a in seen || !mentions(el.getAttribute(a))) return;
          seen[a] = el.getAttribute(a);
          tracked.set(el, seen);
          attrNodes.push({ el: el, attr: a });
        });
      });
    });
  }
  function drawn(target, attr) {
    var d = tracked.get(target);
    if (attr) return d && typeof d === 'object' ? (d[attr] || null) : null;
    return typeof d === 'string' ? d : null;
  }

  /* Writes a system's names into a drawn string: data.boardOrg becomes its
     orgName and, for a system with a place, data.boardPlace becomes that place.
     dict, when given, is the board's catalogue; its translation of boardOrg
     ("Municipality of Zuiddrecht") becomes orgName too, unless the place
     replacement rewrites it ("Municipality of Baarn"). */
  function localise(s, sys, dict) {
    if (!data.boardOrg || typeof s !== 'string') return s;
    var hasPlace = !!(sys.place && placeRe);
    if (sys.orgName) {
      s = s.split(data.boardOrg).join(sys.orgName);
      var other = dict && dict[data.boardOrg];
      if (!hasPlace && typeof other === 'string' && other) s = s.split(other).join(sys.orgName);
    }
    if (!hasPlace) return s;
    var from = s;
    return from.replace(placeRe, function (m, pre, place, at) {
      var start = at + pre.length;
      var kept = keptNames.some(function (k) {
        return from.substr(start - k.before.length, k.before.length) === k.before &&
          from.substr(start + place.length, k.after.length) === k.after;
      });
      return kept ? m : pre + sys.place;
    });
  }

  /* The site footer is drawn for the boards' organisation (its text names
     data.boardOrg). A system that carries its own `footer` replaces that footer
     with one of its own: a logo, an intro with a contact button, columns of
     links and a closing note, in the system's colours. The drawn footer is kept
     on the element, so switching back restores it. */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function footerHtml(f, sys) {
    var ink = f.ink || '#ffffff';
    var logos = sys.logos || {};
    var logo = f.logo && logos[f.logo] ? '<img src="' + esc(new URL(logos[f.logo], base).href) + '" alt="' + esc(sys.orgName || '') + '" style="height: 40px; width: auto; align-self: flex-start; margin-bottom: 6px">' : '';
    var band = f.band ? '<div aria-hidden="true" style="height: 6px; background: ' + esc(f.band) + '"></div>' : '';
    var cols = (f.columns || []).map(function (c) {
      var items = (c.items || []).map(function (it) {
        return '<li>' + (typeof it === 'string' ? esc(it) : '<a href="#" style="color: ' + esc(ink) + '">' + esc(it.label) + '</a>') + '</li>';
      }).join('');
      return '<div><h2 style="margin: 0 0 14px; font-size: 18px; font-weight: 700; color: ' + esc(ink) + '">' + esc(c.title) + '</h2>' +
        '<ul style="margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; font-size: 16px">' + items + '</ul></div>';
    }).join('');
    return band +
      '<div style="max-width: 1280px; margin: 0 auto; padding: 56px 24px 44px; display: flex; flex-wrap: wrap; gap: 40px 72px; color: ' + esc(ink) + '">' +
      '<div style="flex: 1 1 300px; max-width: 380px; display: flex; flex-direction: column; gap: 18px">' + logo +
      '<p style="margin: 0; font-size: 17px; line-height: 1.6">' + esc(f.intro) + '</p>' +
      (f.button ? '<a href="#" style="align-self: flex-start; display: inline-flex; align-items: center; height: 44px; padding: 0 18px; border: 2px solid ' + esc(ink) + '; border-radius: 4px; font-size: 17px; font-weight: 500; text-decoration: none; color: ' + esc(ink) + '">' + esc(f.button) + '</a>' : '') +
      '</div><div style="flex: 2 1 480px; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 32px">' + cols + '</div></div>' +
      (f.note ? '<div style="background: ' + esc(f.noteBackground || f.background || '') + '"><p style="max-width: 1280px; box-sizing: border-box; margin: 0 auto; padding: 16px 24px; font-size: 14px; color: ' + esc(ink) + '">' + esc(f.note) + '</p></div>' : '');
  }
  function swapFooters(sys) {
    if (!document.body) return;
    document.querySelectorAll('footer').forEach(function (f) {
      if (!f.hasAttribute('data-sc-footer-default')) {
        if (!data.boardOrg || f.textContent.indexOf(data.boardOrg) < 0) return;
        f.setAttribute('data-sc-footer-default', f.innerHTML);
        f.setAttribute('data-sc-footer-background', f.style.background || '');
      }
      var own = sys.footer;
      f.innerHTML = own ? footerHtml(own, sys) : f.getAttribute('data-sc-footer-default');
      f.style.background = own ? (own.background || '') : f.getAttribute('data-sc-footer-background');
      f.style.fontFamily = own && sys.font ? sys.font.family : '';
    });
  }

  function apply(id) {
    if (!data || !data.systems) return;
    var sys = data.systems[id] || data.systems[data.default];
    if (!sys) return;
    current = data.systems[id] ? id : data.default;
    var root = document.documentElement;
    var vars = sys.vars || {};
    Object.keys(vars).forEach(function (k) { root.style.setProperty(k, vars[k]); });
    if (sys.font) {
      root.style.setProperty('--sc-font', sys.font.family);
      root.style.setProperty('--sc-font-heading', sys.font.heading || sys.font.family);
      fontLink(sys.font.google);
    }
    var logos = sys.logos || {};
    document.querySelectorAll('img[data-sc-logo]').forEach(function (img) {
      var role = img.getAttribute('data-sc-logo');
      if (logos[role]) img.src = new URL(logos[role], base).href;
    });
    var written = [];
    document.querySelectorAll('[data-sc-org]').forEach(function (el) {
      if (!el.hasAttribute('data-sc-org-default')) el.setAttribute('data-sc-org-default', el.textContent);
      el.textContent = sys.orgName || el.getAttribute('data-sc-org-default');
      if (el.firstChild) written.push(el.firstChild);
    });
    swapFooters(sys);
    collect();
    textNodes.forEach(function (n) { n.nodeValue = localise(tracked.get(n), sys); written.push(n); });
    attrNodes.forEach(function (a) { a.el.setAttribute(a.attr, localise(tracked.get(a.el)[a.attr], sys)); });
    currentSys = sys;
    root.setAttribute('data-sc-header', sys.headerStyle || 'default');
    var look = fromQuery('look');
    root.setAttribute('data-sc-look', look || sys.look || 'default');
    root.setAttribute('data-sc-shape', look ? 'default' : (sys.shape || 'default'));
    root.setAttribute('data-sc-ds', current);
    window.dispatchEvent(new CustomEvent('screens-theme', { detail: { id: current, system: sys, nodes: written, attrs: attrNodes.slice() } }));
  }

  var ready = fetch(dataUrl.href, { credentials: 'omit' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .catch(function () { return null; })
    .then(function (json) {
      data = json;
      if (!data) return null;
      prepareNames();
      var wanted = fromQuery() || readStore() || data.default;
      if (!data.systems[wanted]) wanted = data.default;
      apply(wanted);
      return data;
    });

  window.screensTheme = {
    ready: ready,
    get: function () { return current; },
    set: function (id) {
      writeStore(id);
      return ready.then(function () { apply(id); return current; });
    },
    drawn: drawn,
    localise: function (s, dict) { return data && currentSys ? localise(s, currentSys, dict) : s; },
    logoUrl: function (id, role) {
      if (!data || !data.systems[id]) return null;
      var p = (data.systems[id].logos || {})[role];
      return p ? new URL(p, base).href : null;
    }
  };
})();

/* ============================================================
   Screens language runtime
   ------------------------------------------------------------
   The boards are drawn in Dutch. In English the gallery overlays
   screens.json with i18n/en/_gallery.json (set and row titles,
   app blurbs) and each board document is translated from its
   catalogue in i18n/en/<Key>.json plus i18n/en/_common.json:
   every text node and placeholder, title, aria-label and alt
   whose Dutch text is a key in the catalogue gets its English
   value. Text the theme rewrote for a design system is looked
   up by its drawn text and the English value gets the same
   organisation and place (screensTheme.drawn and .localise).
   Names, addresses and dates have no entry and stay as
   drawn. A board without a catalogue stays Dutch; the gallery
   marks it.

   The language comes from lang.js when it is loaded (gallery
   pages), else from ?lang=, else from the same stored choice
   ("kit.lang"), else nl. Board documents sit in an iframe and
   load only this file, so the last three carry it there.

   API: window.screensI18n.lang, .applyGallery(screens, overlay),
   .translateBoard(key) (resolves to the catalogue coverage, or
   null when the board has none), and in a board document .done
   (resolves the same way once the board's own translation ran).
   The board is translated after the theme's first apply, and every
   later "screens-theme" event has the text nodes and attributes
   the theme wrote (the organisation and place names) translated
   again, so a design-system
   switch keeps the board in English. Only those nodes: translating
   the whole board twice would turn an English value that is also a
   Dutch key ("Past", "Map") into something else.
   ============================================================ */
(function () {
  'use strict';

  var LANG_KEY = 'kit.lang';
  var script = document.currentScript;
  var base = new URL('.', script ? script.src : window.location.href);

  function readLang() {
    if (window.kitLang && window.kitLang.lang) return window.kitLang.lang;
    var q = null;
    try { q = new URLSearchParams(window.location.search).get('lang'); } catch (e) { /* ignore */ }
    if (q) return String(q).toLowerCase();
    try { return window.localStorage.getItem(LANG_KEY) || 'nl'; } catch (e) { return 'nl'; }
  }
  var lang = readLang();

  function fetchJson(name) {
    return fetch(new URL(name, base).href, { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* Overlay set titles, row titles and app blurbs (G, _gallery.json) and board
     titles and notes (IDX, index.json, written from the catalogues) in place. */
  function applyGallery(S, G, IDX) {
    if (!S) return S;
    G = G || {};
    (S.sets || []).forEach(function (set) {
      if (G.sets && G.sets[set.id]) set.title = G.sets[set.id];
      (set.rows || []).forEach(function (row) {
        var k = set.id + '/' + row.id;
        if (G.rows && G.rows[k]) row.title = G.rows[k];
        if (row.blurb && G.blurbs && G.blurbs[row.blurb]) row.blurb = G.blurbs[row.blurb];
      });
    });
    Object.keys(S.boards || {}).forEach(function (name) {
      var b = S.boards[name];
      if (b.blurb && G.blurbs && G.blurbs[b.blurb]) b.blurb = G.blurbs[b.blurb];
      var t = IDX && IDX.boards && IDX.boards[name];
      if (t) {
        if (t.title) b.title = t.title;
        if (t.note) b.note = t.note;
      }
    });
    return S;
  }

  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  /* The dictionary of the board this document shows, once translated. */
  var boardDict = null;

  function theme() { return window.screensTheme && window.screensTheme.drawn ? window.screensTheme : null; }
  function drawnText(target, attr) { var t = theme(); return (t && t.drawn(target, attr)) || null; }
  function localised(v, dict) { var t = theme(); return t ? t.localise(v, dict) : v; }

  function translateNode(n, dict) {
    var v = dict[norm(drawnText(n) || n.nodeValue)];
    if (typeof v !== 'string' || !v) return false;
    v = localised(v, dict);
    /* keep the surrounding whitespace so inline layout does not shift */
    n.nodeValue = n.nodeValue.replace(/^(\s*)[\s\S]*?(\s*)$/, '$1' + v.replace(/\$/g, '$$$$') + '$2');
    return true;
  }
  /* null when the attribute has no translatable text, else whether it was translated */
  function translateAttr(el, a, dict) {
    var key = norm(drawnText(el, a) || el.getAttribute(a) || '');
    if (!/[A-Za-z]{2}/.test(key)) return null;
    var v = dict[key];
    if (typeof v !== 'string' || !v) return false;
    el.setAttribute(a, localised(v, dict));
    return true;
  }

  function applyCatalogue(dict) {
    var hits = 0, total = 0;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode && n.parentNode.nodeName;
        if (p === 'SCRIPT' || p === 'STYLE') return NodeFilter.FILTER_REJECT;
        return /[A-Za-z]{2}/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      total++;
      if (translateNode(n, dict)) hits++;
    });
    ATTRS.forEach(function (a) {
      document.querySelectorAll('[' + a + ']').forEach(function (el) {
        var r = translateAttr(el, a, dict);
        if (r === null) return;
        total++;
        if (r) hits++;
      });
    });
    return { hits: hits, total: total };
  }

  function translateBoard(key) {
    if (lang !== 'en' || !key) return Promise.resolve(null);
    return Promise.all([fetchJson('i18n/en/_common.json'), fetchJson('i18n/en/' + encodeURIComponent(key) + '.json')])
      .then(function (res) {
        if (!res[1]) return null;
        var dict = {};
        [res[0], res[1]].forEach(function (d) { if (d) Object.keys(d).forEach(function (k) { if (k.charAt(0) !== '_') dict[k] = d[k]; }); });
        boardDict = dict;
        var r = applyCatalogue(dict);
        var t = dict[norm(document.title || '')];
        if (typeof t === 'string' && t) document.title = t;
        document.documentElement.setAttribute('lang', 'en');
        return r;
      });
  }

  window.addEventListener('screens-theme', function (e) {
    if (!boardDict || !e.detail) return;
    (e.detail.nodes || []).forEach(function (n) { if (n && n.nodeType === 3) translateNode(n, boardDict); });
    (e.detail.attrs || []).forEach(function (a) { if (a && a.el) translateAttr(a.el, a.attr, boardDict); });
  });

  window.screensI18n = { lang: lang, applyGallery: applyGallery, translateBoard: translateBoard, fetchJson: fetchJson };

  /* Inside a board document (no gallery script present) translate on load. The host serves
     boards both as boards/<Key>.html and, without the extension, as boards/<Key>. */
  function boardKey() {
    var m = /\/boards\/([^\/?#.]+)(?:\.html)?$/.exec(window.location.pathname);
    return m ? decodeURIComponent(m[1]) : null;
  }
  var key = boardKey();
  /* .done resolves once the board text is final, so a PNG export can wait for it. */
  window.screensI18n.done = Promise.resolve(null);
  if (key && lang === 'en') {
    window.screensI18n.done = new Promise(function (resolve) {
      /* After the theme's first apply, which writes the Dutch organisation name. */
      var themed = window.screensTheme ? window.screensTheme.ready.catch(function () { return null; }) : Promise.resolve(null);
      var run = function () {
        themed.then(function () { return translateBoard(key); }).then(function (r) {
          window.dispatchEvent(new CustomEvent('screens-i18n', { detail: r }));
          resolve(r);
        }, function () { resolve(null); });
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
    });
  }
})();
