// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Northwind stage (index.html): preloads every state of one actor's half of the film in its own
// frame, fills each board with the demo's seed, and wires the board's own controls so that a click
// shows the next state. The fill follows the film's storyboard (design-system
// preview/films/op-connect/storyboard.html): the same seed text, the demo look (square cards and
// panels, 4 px buttons and fields).
'use strict';

const params = new URLSearchParams(location.search);
const WHO = params.get('as') === 'tom' ? 'tom' : 'olivia';
const BOARDS = 'ds/preview/screens/boards/';
const ORG = 'Northwind';

// One actor's states, in the order the film shows them. inset: the board draws its screen inside a
// captioned frame, so the frame is laid out 1440 wide and cropped to the screen.
const STATES = {
	olivia: [
		{ name: 'dashboard', board: 'TbShell', inset: true },
		{ name: 'inbox', board: 'MlInbox' },
		{ name: 'thread', board: 'MlLinkWorkPackage' },
		{ name: 'link', board: 'MlLinkWorkPackage' },
		{ name: 'linked', board: 'MlThread' },
		{ name: 'deckcard', board: 'MlDeckCardFromMail', inset: true },
		{ name: 'deck', page: 'deck.html?as=olivia' },
	],
	tom: [
		{ name: 'workpackages', board: 'OpWorkPackages' },
		{ name: 'workpackage', board: 'OpWorkPackageNextcloud' },
		{ name: 'deck', page: 'deck.html?as=tom' },
		{ name: 'reflected', board: 'OpWorkPackageNextcloud' },
	],
}[WHO];

// The thread the film follows, written over the boards' sample thread (storyboard.html, THREAD).
const THREAD = [
	['Gantt export cuts off the last week', 'Rollout plan phase 2, Voorbeeldzaken'],
	['3 messages · Customers / Kassel · not linked', '6 messages · Customers / Voorbeeldzaken · not linked'],
	['3 messages, later replies are linked too', '6 messages, later replies are linked too'],
	['jana.koehler@stadtwerke-kassel.de', 'bas.hendriks@minvoorbeeldzaken.example'],
	['Jana Köhler, today 04:00', 'Bas Hendriks, today 06:00'],
	['Jana Köhler', 'Bas Hendriks'],
	['Today 04:00', 'Today 06:00'],
	['Hello Olivia,', 'Hi Olivia,'],
	['Kind regards,', 'Best regards,'],
	['When we export the Gantt chart to PDF, the plan stops at week 43. The last week is not on the page.', 'Please find the rollout plan for phase 2 attached. We propose to start with the planning department.'],
	['Thanks Jana. Could you send two screenshots, one of the chart and one of the export settings?', 'Thanks Bas. Two remarks on the folder structure, see below.'],
	['gantt-week-44-missing.png', 'Rollout-plan-phase-2.pdf'],
	['412 KB, Jana, today', '1.8 MB, Bas, 8 Oct'],
	['export-settings.png', 'oidc-client-settings.xlsx'],
	['188 KB, Jana, today', '46 KB, Tom, 9 Oct'],
	['2 attachments', '2 attachments in this conversation'],
	['Gantt PDF export drops trailing columns', 'Link Nextcloud project folders on rollout'],
	['#58231', '#58412'],
	['Priya Ram…', 'Tom Achterberg'],
	['Priya Raman', 'Tom Achterberg'],
	['exact number', 'same people'],
	['Jana', 'Bas'],
	['JK', 'BH'],
];
const BODY = 'Good. Then we are go for 2 November. One more request from the department head: can the kick-off move to the afternoon?';

const frames = {};
let current = null;
let filled = 0;

// ---- Text and DOM helpers -------------------------------------------------------------------

function patchText(root, rules) {
	const doc = root.ownerDocument || root;
	const walker = doc.createTreeWalker(root.body || root, NodeFilter.SHOW_TEXT);
	const nodes = [];
	while (walker.nextNode()) nodes.push(walker.currentNode);
	for (const n of nodes) {
		let v = n.nodeValue;
		for (const [a, b] of rules) if (v.includes(a)) v = v.split(a).join(b);
		if (v !== n.nodeValue) n.nodeValue = v;
	}
}
/** An element's own text: its text nodes, without its children's. */
const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('').trim();
/** Every element whose own text is `text` (an icon beside the text may be its child). */
const leaves = (root, text) => [...root.querySelectorAll('*')].filter((e) => own(e) === text);
const leaf = (root, text) => leaves(root, text)[0] || null;
/** Sets the own text of the elements that read `from`; the first `n` of them, or all. */
function setLeaf(root, from, to, n = Infinity) {
	leaves(root, from).slice(0, n).forEach((e) => {
		const t = [...e.childNodes].find((c) => c.nodeType === 3 && c.nodeValue.trim());
		t.nodeValue = t.nodeValue.replace(from, to);
	});
}
/** The first element under root whose text contains every one of `texts`, smallest first. */
function holding(root, ...texts) {
	const all = [...root.querySelectorAll('*')].filter((e) => texts.every((t) => e.textContent.includes(t)));
	return all.length ? all[all.length - 1] : null;
}
function on(el, fn) {
	if (!el) return;
	el.style.cursor = 'pointer';
	el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); });
}

// ---- What every board gets ------------------------------------------------------------------

/** The demo look (screens.css, html[data-sc-look="demo"]), kept when theme.js sets the system's look. */
function demoLook(doc) {
	const html = doc.documentElement;
	html.setAttribute('data-sc-look', 'demo');
	new doc.defaultView.MutationObserver(() => {
		if (html.getAttribute('data-sc-look') !== 'demo') html.setAttribute('data-sc-look', 'demo');
	}).observe(html, { attributes: true, attributeFilter: ['data-sc-look'] });
	const st = doc.createElement('style');
	st.textContent = 'html, body { overflow: hidden !important } .kit-lang { display: none !important }'
		+ ' .stage-toast { position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%); z-index: 50; display: flex; align-items: center; gap: 12px;'
		+ ' padding: 12px 18px; background: var(--sc-work-ink, #1b1c1d); color: #fff; font-size: 15px; font-weight: 600; box-shadow: 0 8px 24px rgba(27,28,29,.24); border-radius: var(--sc-radius, 4px) }';
	doc.head.appendChild(st);
}
function org(doc) {
	for (const e of doc.querySelectorAll('[data-sc-org]')) e.textContent = ORG;
	// Northwind has no emblem: the design system's logo stays out of its bar.
	for (const e of doc.querySelectorAll('img[data-sc-logo]')) e.style.display = 'none';
	patchText(doc, [['Gemeente Zuiddrecht', ORG]]);
}
/** The board's links go nowhere: the stage decides what a click shows. */
function quietLinks(doc) {
	doc.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href]')) e.preventDefault(); }, true);
}
/** Tom's half: the bar's account block is Tom's. */
function asTom(doc) {
	const role = leaf(doc, 'Delivery lead');
	if (!role) return;
	let block = role;
	for (let i = 0; i < 3 && block.parentElement; i++) block = block.parentElement;
	setLeaf(block, 'Delivery lead', 'Integration engineer');
	setLeaf(block, 'Olivia Brandt', 'Tom Achterberg');
	setLeaf(block, 'OB', 'TA');
	const button = role.closest('button');
	if (button && button.getAttribute('aria-label')) button.setAttribute('aria-label', 'Account menu of Tom Achterberg');
}
/** The attachments' badges: the seed's files are a PDF and a sheet. */
function badges(doc) {
	const b = leaves(doc, 'PNG');
	if (b[0]) { b[0].textContent = 'PDF'; b[0].style.background = '#ab0000'; }
	if (b[1]) { b[1].textContent = 'XLSX'; b[1].style.background = '#538b28'; }
}
function threadText(doc) {
	patchText(doc, THREAD);
	const p = [...doc.querySelectorAll('p')].find((e) => e.textContent.includes('last week of the plan'));
	if (p) p.textContent = BODY;
	badges(doc);
}
/** A short confirmation at the bottom of the screen, as Nextcloud's toasts. */
function toast(doc, text) {
	const t = doc.createElement('div');
	t.className = 'stage-toast';
	t.textContent = text;
	doc.body.appendChild(t);
	setTimeout(() => t.remove(), 4000);
}

/**
 * The bar's All apps button opens the canon's apps panel (the one the OpHeader board draws pressed),
 * under this bar; its rows show another state. `go` maps an app name to a state.
 */
function appsMenu(doc, go, src = doc) {
	const button = [...doc.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'All apps');
	const demo = src.querySelector('.op-hd-demo');
	if (!button || !demo) return;
	const bar = button.closest('header') || button.parentElement.parentElement;
	demo.style.display = 'block';
	const files = leaves(demo, 'Files')[0];
	let panel = files;
	while (panel && !(panel.textContent.includes('Hours and budgets') && panel.textContent.includes('Files'))) panel = panel.parentElement;
	if (!panel) { demo.style.display = ''; return; }
	const pr = panel.getBoundingClientRect();
	const demoBar = [...demo.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'All apps');
	const dx = demoBar ? pr.left - demoBar.getBoundingClientRect().left : 0;
	const copy = doc.importNode(panel, true);
	demo.style.display = '';
	setLeaf(copy, 'Tasks', 'Deck');
	setLeaf(copy, 'Work packages as cards', 'Boards and cards');
	const br = button.getBoundingClientRect();
	const top = (bar ? bar.getBoundingClientRect().bottom : br.bottom) + doc.defaultView.scrollY;
	Object.assign(copy.style, { position: 'absolute', left: (br.left + dx + doc.defaultView.scrollX) + 'px', top: top + 'px', zIndex: 40, display: 'none', width: pr.width + 'px' });
	copy.dataset.stageMenu = 'apps';
	copy.setAttribute('aria-label', 'All apps');
	doc.body.appendChild(copy);
	on(button, () => { copy.style.display = copy.style.display === 'none' ? '' : 'none'; button.setAttribute('aria-expanded', String(copy.style.display !== 'none')); });
	doc.addEventListener('click', (e) => { if (!copy.contains(e.target) && !button.contains(e.target)) copy.style.display = 'none'; });
	for (const row of copy.querySelectorAll('a, [role="menuitem"]')) {
		const name = (row.querySelector('*') ? [...row.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim()) : row);
		const app = name ? name.textContent.trim() : '';
		row.dataset.app = app;
		const target = go(app);
		on(row, () => { copy.style.display = 'none'; if (target) show(target); });
	}
}

// ---- The states -----------------------------------------------------------------------------

const FILL = {
	dashboard(doc) {
		setLeaf(doc, 'Tasks', 'OpenProject', 1);
		setLeaf(doc, 'Upcoming work packages, assigned to you', 'Work packages you follow');
		patchText(doc, [
			['Prepare demo for Malmo Energi', 'Link Nextcloud project folders on rollout'],
			['#58455', '#58412'],
			['from the mail of Sven Lindqvist', 'in development, Tom Achterberg'],
			['Tue 13 Oct', 'Fri 30 Oct'],
			['Move kick-off to the afternoon', 'Single sign-on through Keycloak'],
			['#58441', '#58390'],
			['from the mail of Bas Hendriks', 'in review, Tom Achterberg'],
			['Thu 15 Oct', 'Fri 23 Oct'],
			['Closed just now from the dashboard', 'closed yesterday'],
			['Sven Lindqvist', 'Bas Hendriks'],
			['Request for a demo, 1,200 users', 'Rollout plan phase 2, Voorbeeldzaken'],
		]);
		setLeaf(doc, 'SL', 'BH');
		setLeaf(doc, '07:00', '06:00', 1);
		const types = leaves(doc, 'TASK');
		for (const t of [types[0], types[1]]) if (t) { t.textContent = 'FEATURE'; t.style.color = '#538b28'; }
		const wp = leaf(doc, '#58412');
		const row = wp && wp.closest('li, label, [role="listitem"]');
		if (row) row.dataset.wp = '58412';
		on(leaf(doc, 'Open the inbox') && leaf(doc, 'Open the inbox').closest('a, button'), () => show('inbox'));
		const bas = leaf(doc, 'Rollout plan phase 2, Voorbeeldzaken');
		on(bas && bas.closest('a, li, button'), () => show('inbox'));
		appsMenu(doc, (app) => ({ Mail: 'inbox', Deck: 'deck' })[app]);
	},
	inbox(doc) {
		const subject = leaf(doc, 'Rollout plan phase 2, Voorbeeldzaken');
		const li = subject && subject.closest('li');
		if (!li) return;
		// Unread, as the other unread rows: the dot, the bold sender and subject, the time in ink.
		const a = li.querySelector('a');
		const dot = a.firstElementChild && a.firstElementChild.firstElementChild;
		if (dot) dot.style.background = 'var(--sc-primary, #3669a5)';
		const name = leaf(li, 'Bas Hendriks');
		if (name) name.style.fontWeight = '700';
		subject.style.fontWeight = '600';
		const time = leaf(li, '06:00');
		if (time) Object.assign(time.style, { fontWeight: '600', color: 'var(--sc-work-ink, #1b1c1d)' });
		// Not linked yet: no work package chip.
		const chip = leaf(li, 'FEATURE');
		if (chip && chip.parentElement) chip.parentElement.remove();
		// The newest conversation at the top.
		li.parentElement.prepend(li);
		const sven = leaf(doc, 'Sven Lindqvist');
		if (sven) setLeaf(sven.closest('li'), '07:00', '05:40');
		li.dataset.thread = 'Rollout plan phase 2, Voorbeeldzaken';
		on(a, () => show('thread'));
		appsMenu(doc, (app) => ({ Deck: 'deck' })[app]);
	},
	thread(doc) {
		threadText(doc);
		const main = doc.querySelector('main');
		const aside = main && main.parentElement.lastElementChild;
		if (aside && aside !== main) aside.style.display = 'none';
		const button = [...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Link to work package');
		on(button, () => show('link'));
	},
	link(doc) {
		threadText(doc);
		const input = [...doc.querySelectorAll('input')].find((i) => i.value === '58231' || i.value === '58412');
		for (const e of doc.querySelectorAll('span, strong, b')) {
			if (e.childElementCount === 0 && e.textContent.trim() === 'BUG') { e.textContent = 'FEATURE'; e.style.color = '#538b28'; }
		}
		const id = [...leaves(doc, '#58412')].find((e) => e.closest('main') === null);
		const result = id && id.closest('a, button, li, [role="option"]');
		// The results show once Olivia has typed: the project's heading and the work package.
		const heading = [...doc.querySelectorAll('*')].find((e) => /^in northwind rollout voorbeeldzaken$/i.test(own(e)));
		const hide = [heading, result].filter(Boolean);
		if (result) result.dataset.wp = '58412';
		if (input) {
			input.value = '';
			input.setAttribute('placeholder', 'Search by subject or #id');
			input.dataset.picker = 'work package';
			for (const e of hide) e.style.visibility = 'hidden';
			input.addEventListener('input', () => { for (const e of hide) e.style.visibility = input.value.trim().length >= 3 ? 'visible' : 'hidden'; });
		}
		let picked = false;
		if (result) {
			result.style.background = 'transparent';
			on(result, () => { picked = true; result.style.background = 'var(--sc-primary-light, #eaf0f7)'; result.setAttribute('aria-selected', 'true'); });
		}
		const link = [...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Link');
		on(link, () => { if (picked) show('linked'); });
	},
	linked(doc) {
		// The message menu of Bas's last message, as MlDeckCardFromMail draws it.
		const more = [...doc.querySelectorAll('button')].filter((b) => b.getAttribute('aria-label') === 'More actions for this message').pop();
		const source = frames.deckcard && frames.deckcard.contentDocument;
		const item = source && leaf(source, 'New event from this mail');
		let menu = item;
		while (menu && !/shadow/.test(menu.getAttribute('style') || '')) menu = menu.parentElement;
		if (more && menu) {
			const copy = doc.importNode(menu, true);
			const mr = menu.getBoundingClientRect();
			const br = more.getBoundingClientRect();
			// It opens upwards: the message is at the foot of the screen.
			Object.assign(copy.style, { position: 'absolute', left: (br.right - mr.width) + 'px', top: (br.top - mr.height - 6 + doc.defaultView.scrollY) + 'px', zIndex: 40, display: 'none', margin: 0, width: mr.width + 'px' });
			copy.dataset.stageMenu = 'message';
			copy.setAttribute('role', 'menu');
			doc.body.appendChild(copy);
			// No row is highlighted until the pointer is on it.
			for (const row of copy.querySelectorAll('[role="menuitem"]')) {
				row.style.background = '';
				row.style.fontWeight = '';
				row.addEventListener('mouseenter', () => { row.style.background = 'var(--sc-work-ground, #f5f6f8)'; });
				row.addEventListener('mouseleave', () => { row.style.background = ''; });
			}
			const deck = [...copy.querySelectorAll('[role="menuitem"]')].find((r) => r.textContent.includes('New Deck card from this mail'));
			for (const e of copy.querySelectorAll('*')) if (e.style && e.style.color && deck && deck.contains(e)) e.style.color = '';
			on(more, () => { copy.style.display = copy.style.display === 'none' ? '' : 'none'; });
			doc.addEventListener('click', (e) => { if (!copy.contains(e.target) && !more.contains(e.target)) copy.style.display = 'none'; });
			on(deck, () => { copy.style.display = 'none'; show('deckcard'); });
		}
		appsMenu(doc, (app) => ({ Deck: 'deck', Mail: 'inbox' })[app]);
	},
	deckcard(doc) {
		const item = leaf(doc, 'New event from this mail');
		let menu = item;
		while (menu && !/shadow/.test(menu.getAttribute('style') || '')) menu = menu.parentElement;
		if (menu) menu.style.display = 'none';
		// The panel's buttons sit at its foot, inside the screen.
		const create = [...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Create card');
		const row = create && create.parentElement;
		const aside = create && create.closest('aside');
		if (row && aside) {
			aside.style.position = 'relative';
			const ar = aside.getBoundingClientRect();
			// The iframe is moved up by the frame's caption: the screen's foot is at 900 plus that.
			const foot = 900 - parseFloat(frames.deckcard.style.top || 0);
			Object.assign(row.style, { position: 'absolute', left: getComputedStyle(aside).paddingLeft, top: (foot - ar.top - 64) + 'px', margin: 0 });
		}
		on(create, () => {
			show('linked');
			toast(frames.linked.contentDocument, 'Card created in Northwind rollout Voorbeeldzaken, To do');
		});
		const cancel = [...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Cancel');
		on(cancel, () => show('linked'));
	},
	deck(doc) {
		// The bar of the half's other screens, with the theme's variables and fonts, named Deck.
		const src = (WHO === 'tom' ? frames.workpackage : frames.linked).contentDocument;
		const root = src.documentElement.style;
		for (let i = 0; i < root.length; i++) doc.documentElement.style.setProperty(root[i], root.getPropertyValue(root[i]));
		for (const node of src.head.querySelectorAll('style, link[rel="stylesheet"]')) {
			if (node.tagName === 'LINK' && !/^https:/.test(node.getAttribute('href') || '')) continue;
			doc.head.appendChild(doc.importNode(node, true));
		}
		demoLook(doc);
		quietLinks(doc);
		const bar = barOf(src);
		if (!bar) return;
		const copy = doc.importNode(bar, true);
		Object.assign(copy.style, { position: 'absolute', left: 0, top: 0, width: '1440px', boxSizing: 'border-box', zIndex: 20 });
		doc.body.prepend(copy);
		const brand = copy.querySelector('[data-sc-org]');
		if (brand && brand.parentElement) { setLeaf(brand.parentElement, 'Mail', 'Deck'); setLeaf(brand.parentElement, 'OpenProject', 'Deck'); }
		for (const e of copy.querySelectorAll('input')) e.placeholder = 'Search cards, boards or #work package';
		appsMenu(doc, (app) => (WHO === 'tom' ? { 'Work packages': 'reflected', Home: 'reflected' } : { Mail: 'linked' })[app], src);
	},
	workpackages(doc) {
		asTom(doc);
		patchText(doc, [['Move kick-off to the afternoon', 'Kick-off agenda for phase 2']]);
		const id = leaves(doc, '#58412')[0];
		if (id) {
			const row = id.closest('tr, [role="row"], li') || id;
			row.dataset.wp = '58412';
			on(id.closest('a') || id, () => show('workpackage'));
		}
	},
	workpackage(doc) {
		asTom(doc);
		nextcloudGroup(doc);
		appsMenu(doc, (app) => ({ Deck: 'deck' })[app]);
	},
	reflected(doc) {
		asTom(doc);
		nextcloudGroup(doc);
		patchText(doc, [['Northwind rollout Voorbeeldzaken, To do', 'Northwind rollout Voorbeeldzaken, Done, by Tom Achterberg today']]);
		const head = leaf(doc, 'Latest activity');
		const list = head && head.parentElement.nextElementSibling;
		const row = list && list.firstElementChild;
		if (row) {
			const r = row.cloneNode(true);
			patchText(r, [['commented and mentioned you', 'moved the Deck card "Move kick-off to the afternoon" to Done'], ['10 Oct, 16:20', 'today, 09:12']]);
			const quote = [...r.querySelectorAll('*')].find((e) => e.textContent.includes('Folder rename now keeps the link'));
			if (quote) quote.remove();
			list.prepend(r);
		}
		appsMenu(doc, (app) => ({ Deck: 'deck' })[app]);
	},
};

/** The right column's Nextcloud group, named for the recorder; its Deck row too. */
function nextcloudGroup(doc) {
	const mail = leaves(doc, 'Mail').find((e) => e.getBoundingClientRect().left > 1000);
	let group = mail;
	while (group && !(group.textContent.includes('Deck') && group.textContent.includes('Mail') && group.getBoundingClientRect().height > 120)) group = group.parentElement;
	if (group) group.classList.add('attributes-group--nextcloud');
	const deck = leaves(doc, 'Deck').find((e) => e.getBoundingClientRect().left > 1000);
	if (deck && deck.parentElement) deck.parentElement.classList.add('deck');
}

function common(doc) {
	demoLook(doc);
	org(doc);
	quietLinks(doc);
}

// ---- The frames -----------------------------------------------------------------------------

function show(name) {
	const next = frames[name];
	if (!next || current === next) return;
	for (const f of Object.values(frames)) f.classList.toggle('on', f === next);
	current = next;
	window.stage.state = name;
	document.title = 'Northwind: ' + name;
}

/** The workplace bar: the first element round the organisation's name that spans the screen. */
function barOf(doc) {
	let bar = doc.querySelector('[data-sc-org]');
	while (bar && bar.parentElement && bar.getBoundingClientRect().width < 1380) bar = bar.parentElement;
	return bar;
}

/** Lays an inset board's frame out 1440 wide and crops the iframe to the screen inside it. */
function crop(iframe, doc) {
	const board = doc.querySelector('.sc-board');
	if (board) board.style.width = '1490px';
	const bar = barOf(doc);
	if (!bar) return;
	// The screen fills the frame to its foot; the board's next frame stays out of sight.
	const screen = bar.parentElement;
	screen.style.minHeight = '920px';
	screen.style.background = getComputedStyle(screen).backgroundColor === 'rgba(0, 0, 0, 0)' ? 'var(--sc-work-ground, #f5f6f8)' : '';
	const r = bar.getBoundingClientRect();
	iframe.style.left = -Math.round(r.left) + 'px';
	iframe.style.top = -Math.round(r.top) + 'px';
	iframe.style.height = Math.round(900 + r.top) + 'px';
}

async function fill(state, iframe) {
	const doc = iframe.contentDocument;
	const theme = doc.defaultView.screensTheme;
	if (theme && theme.ready) await theme.ready.catch(() => {});
	await new Promise((r) => doc.defaultView.requestAnimationFrame(() => doc.defaultView.requestAnimationFrame(r)));
	if (!state.page) {
		common(doc);
		if (state.inset) crop(iframe, doc);
	}
	FILL[state.name](doc);
	iframe.dataset.filled = '1';
	filled++;
}

window.stage = {
	who: WHO,
	state: null,
	show,
	ready: () => filled === STATES.length,
	/** Called by deck.html when a card lands in another list. */
	moved(card, list) { window.stage.lastMove = { card, list }; },
};

// The menu's copy comes from the deckcard board, so that board fills first; the others in parallel.
const order = [...STATES].sort((a, b) => (a.name === 'deckcard' ? -1 : b.name === 'deckcard' ? 1 : 0));
const loaded = {};
for (const state of STATES) {
	const iframe = document.createElement('iframe');
	iframe.className = 'state';
	iframe.dataset.state = state.name;
	iframe.setAttribute('scrolling', 'no');
	iframe.title = state.name;
	if (state.inset) iframe.style.width = '1490px';
	loaded[state.name] = new Promise((resolve) => iframe.addEventListener('load', resolve, { once: true }));
	iframe.src = state.page || BOARDS + state.board + '.html';
	frames[state.name] = iframe;
	document.body.appendChild(iframe);
}
(async () => {
	for (const state of order) {
		await loaded[state.name];
		await fill(state, frames[state.name]);
	}
})();
show(params.get('state') && frames[params.get('state')] ? params.get('state') : STATES[0].name);
