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
		+ ' padding: 12px 18px; font-family: var(--sc-font, inherit); background: var(--sc-work-ink, #1b1c1d); color: #fff; font-size: 15px; font-weight: 600; box-shadow: 0 8px 24px rgba(27,28,29,.24); border-radius: var(--sc-radius, 4px) }';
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
	// Nothing scrolls the screen, not even a click on a control near its foot.
	doc.defaultView.addEventListener('scroll', () => { if (doc.defaultView.scrollY || doc.defaultView.scrollX) doc.defaultView.scrollTo(0, 0); });
	for (const e of doc.querySelectorAll('*')) e.addEventListener('scroll', () => { if (e.scrollTop) e.scrollTop = 0; });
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
	// The two collapsed messages above Bas's last one: dated as in the linked thread (MlThread).
	setLeaf(doc, '9 Oct', '8 Oct');
}
/** Where an opened menu goes: inside the board, so it takes the board's font and colours. */
function layer(doc) {
	const board = doc.querySelector('.sc-board') || doc.body;
	if (getComputedStyle(board).position === 'static') board.style.position = 'relative';
	return board;
}
/** A short confirmation at the bottom of the screen, as Nextcloud's toasts. */
function toast(doc, text) {
	const t = doc.createElement('div');
	t.className = 'stage-toast';
	t.textContent = text;
	layer(doc).appendChild(t);
	setTimeout(() => t.remove(), 4000);
}

const APPS = [
	['Nextcloud', [['Mail', 'Your mailbox'], ['Deck', 'Boards and cards'], ['Calendar', 'Meetings and dates'], ['Contacts', 'People and organisations'], ['Files', 'Project folders and documents']]],
	['OpenProject', [['Work packages', 'All projects'], ['Boards', 'Agile boards'], ['Gantt', 'Timelines']]],
];
/**
 * The bar's All apps button opens the apps menu under it, as the OpHeader board draws it pressed:
 * Nextcloud's apps, then OpenProject's modules. `go` maps an app to the state its row shows.
 */
function appsMenu(doc, go) {
	const button = [...doc.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'All apps');
	if (!button) return;
	const br = button.getBoundingClientRect();
	const bar = barOf(doc);
	const menu = doc.createElement('div');
	menu.dataset.stageMenu = 'apps';
	menu.setAttribute('role', 'menu');
	menu.setAttribute('aria-label', 'All apps');
	Object.assign(menu.style, {
		position: 'absolute', left: (br.left + doc.defaultView.scrollX) + 'px', top: ((bar ? bar.getBoundingClientRect().bottom : br.bottom) + doc.defaultView.scrollY) + 'px',
		zIndex: 40, display: 'none', width: '560px', boxSizing: 'border-box', padding: '16px', background: '#fff',
		border: '1px solid var(--sc-work-line, #e4e6ea)', boxShadow: '0 8px 24px rgba(27,28,29,.14)', borderRadius: 'var(--sc-radius-dialog, 10px)',
		fontFamily: 'var(--sc-font, inherit)', color: 'var(--sc-work-ink, #1b1c1d)',
	});
	menu.innerHTML = APPS.map(([group, apps]) => `<div style="font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--sc-work-muted, #5e6168); padding: 4px 10px 8px">${group}</div>`
		+ `<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 12px; margin-bottom: 8px">`
		+ apps.map(([name, what]) => `<a href="#" role="menuitem" data-app="${name}" style="display: flex; flex-direction: column; justify-content: center; min-height: 48px; padding: 4px 10px; color: inherit; text-decoration: none; border-radius: var(--sc-radius, 4px)"><span style="font-size: 15px; font-weight: 600">${name}</span><span style="font-size: 13px; color: var(--sc-work-muted, #5e6168)">${what}</span></a>`).join('')
		+ '</div>').join('');
	layer(doc).appendChild(menu);
	on(button, () => { menu.style.display = menu.style.display === 'none' ? '' : 'none'; button.setAttribute('aria-expanded', String(menu.style.display !== 'none')); });
	doc.addEventListener('click', (e) => { if (!menu.contains(e.target) && !button.contains(e.target)) menu.style.display = 'none'; });
	for (const row of menu.querySelectorAll('[data-app]')) {
		row.addEventListener('mouseenter', () => { row.style.background = 'var(--sc-work-ground, #f5f6f8)'; });
		row.addEventListener('mouseleave', () => { row.style.background = ''; });
		const target = go(row.dataset.app);
		on(row, () => { menu.style.display = 'none'; if (target) show(target); });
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
		// The same thread the viewer just linked: the two collapsed messages and Bas's last one
		// open, as on the link state. MlThread draws three more in between; they go, so nothing
		// jumps when the panel becomes the work package.
		const tom = holding(doc, 'Attached the OIDC client settings');
		const article = tom && tom.closest('article');
		if (article) article.style.display = 'none';
		for (const row of doc.querySelectorAll('main button')) {
			if ([...row.querySelectorAll('span')].some((e) => own(e) === '10 Oct')) row.style.display = 'none';
		}
		// Olivia linked it a moment ago.
		setLeaf(doc, 'Olivia Brandt, 8 Oct', 'Olivia Brandt, today');
		// The message menu of Bas's last message, with the items MlDeckCardFromMail draws in it.
		const more = [...doc.querySelectorAll('button')].filter((b) => b.getAttribute('aria-label') === 'More actions for this message').pop();
		if (more) {
			const items = [['Reply'], ['Forward'], null, ['New event from this mail'], ['New work package from this mail'], ['New Deck card from this mail'], null, ['Link this message only']];
			const menu = doc.createElement('div');
			menu.dataset.stageMenu = 'message';
			menu.setAttribute('role', 'menu');
			menu.innerHTML = items.map((i) => (i
				? `<div role="menuitem" style="display: flex; align-items: center; min-height: 40px; padding: 0 12px; font-size: 15px; border-radius: var(--sc-radius, 4px); cursor: pointer">${i[0]}</div>`
				: '<hr style="border: 0; border-top: 1px solid var(--sc-work-line, #e4e6ea); margin: 4px 0">')).join('');
			const br = more.getBoundingClientRect();
			Object.assign(menu.style, {
				position: 'absolute', zIndex: 40, display: 'none', width: '300px', boxSizing: 'border-box', padding: '6px', background: '#fff',
				border: '1px solid var(--sc-work-line, #e4e6ea)', boxShadow: '0 8px 24px rgba(27,28,29,.14)', borderRadius: 'var(--sc-radius-dialog, 10px)',
				fontFamily: 'var(--sc-font, inherit)', color: 'var(--sc-work-ink, #1b1c1d)', left: (br.right - 300) + 'px',
			});
			layer(doc).appendChild(menu);
			// Upwards when the message is at the foot of the screen, else downwards.
			menu.style.display = '';
			const up = br.top - menu.offsetHeight - 6;
			menu.style.top = (up >= 80 ? up : br.bottom + 6) + 'px';
			menu.style.display = 'none';
			for (const row of menu.querySelectorAll('[role="menuitem"]')) {
				row.addEventListener('mouseenter', () => { row.style.background = 'var(--sc-primary-light, #eaf0f7)'; });
				row.addEventListener('mouseleave', () => { row.style.background = ''; });
			}
			const deck = [...menu.querySelectorAll('[role="menuitem"]')].find((r) => r.textContent === 'New Deck card from this mail');
			on(more, () => { menu.style.display = menu.style.display === 'none' ? '' : 'none'; });
			doc.addEventListener('click', (e) => { if (!menu.contains(e.target) && !more.contains(e.target)) menu.style.display = 'none'; });
			on(deck, () => { menu.style.display = 'none'; show('deckcard'); });
		}
		appsMenu(doc, (app) => ({ Deck: 'deck', Mail: 'inbox' })[app]);
	},
	deckcard(doc) {
		// The same thread as the linked state: the messages between go.
		const tom = holding(doc, 'Attached the OIDC client settings');
		const between = tom && tom.closest('button, article');
		if (between) between.style.display = 'none';
		for (const r of doc.querySelectorAll('main button')) {
			if ([...r.querySelectorAll('span')].some((e) => own(e) === '10 Oct')) r.style.display = 'none';
		}
		const item = leaf(doc, 'New event from this mail');
		let menu = item;
		while (menu && !/shadow/.test(menu.getAttribute('style') || '')) menu = menu.parentElement;
		if (menu) menu.style.display = 'none';
		// Two equal columns that shrink: the seed's board name is longer than the board's sample.
		for (const g of doc.querySelectorAll('aside [style*="grid-template-columns: 1fr 1fr"]')) {
			g.style.gridTemplateColumns = 'minmax(0, 1fr) minmax(0, 1fr)';
			for (const c of g.querySelectorAll('button, select, input, span')) c.style.minWidth = '0';
		}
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
		appsMenu(doc, (app) => (WHO === 'tom' ? { 'Work packages': 'reflected' } : { Mail: 'linked' })[app]);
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
		// The latest activity starts with the move: a copy of Tom's comment, reworded, above it.
		const said = leaf(doc, 'commented and mentioned you');
		const item = said && said.closest('li');
		if (item) {
			const r = item.cloneNode(true);
			patchText(r, [['commented and mentioned you', 'moved the Deck card "Move kick-off to the afternoon" to Done'], ['10 Oct, 16:20', 'today, 09:12']]);
			let quote = [...r.querySelectorAll('*')].filter((e) => e.textContent.includes('Folder rename now keeps the link')).pop();
			while (quote && quote.parentElement !== r && quote.parentElement.textContent.trim() === quote.textContent.trim()) quote = quote.parentElement;
			if (quote) quote.remove();
			item.before(r);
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

// The states that show the link between Mail, Deck and OpenProject, which is not built: a label says
// so on the page. The film records with ?film=1, where the label stays off.
const NOT_BUILT = ['link', 'linked', 'deckcard', 'workpackage', 'reflected'];
const notBuilt = document.createElement('div');
notBuilt.className = 'stage-not-built';
notBuilt.setAttribute('role', 'note');
notBuilt.textContent = params.get('lang') === 'nl'
	? 'Nog niet gebouwd: dit scherm is een ontwerp van de koppeling tussen Mail, Deck en OpenProject.'
	: 'Not built yet: this screen is a design of the link between Mail, Deck and OpenProject.';
notBuilt.hidden = true;
if (!params.has('film')) document.body.appendChild(notBuilt);

function show(name) {
	const next = frames[name];
	if (!next || current === next) return;
	for (const f of Object.values(frames)) f.classList.toggle('on', f === next);
	current = next;
	window.stage.state = name;
	document.title = 'Northwind: ' + name;
	notBuilt.hidden = !NOT_BUILT.includes(name);
}

/** The workplace bar: the first element round the organisation's name that spans the screen. */
function barOf(doc) {
	let bar = doc.querySelector('[data-sc-org]');
	while (bar && bar.parentElement && bar.getBoundingClientRect().width < 1380) bar = bar.parentElement;
	return bar;
}

/** Lays an inset board's frame out 1440 wide and crops the iframe to the screen inside it. */
function crop(iframe, doc) {
	const bar = barOf(doc);
	if (!bar) return;
	// The captioned frame round the screen: laid out 1440 wide, borderless, down to the screen's foot.
	let frame = bar.parentElement;
	while (frame && frame !== doc.body && !(parseFloat(getComputedStyle(frame).borderTopWidth) >= 1 && frame.getBoundingClientRect().width >= 1380)) frame = frame.parentElement;
	if (frame && frame !== doc.body) Object.assign(frame.style, { width: '1440px', maxWidth: 'none', boxSizing: 'border-box', border: '0', minHeight: '900px' });
	const board = doc.querySelector('.sc-board');
	if (board) board.style.width = '1490px';
	// The frame's own wrappers are narrower than the frame (the board's caption column): widen them
	// too, so the screen's right edge is not clipped.
	for (let e = frame && frame.parentElement; e && e !== board && e !== doc.body; e = e.parentElement) {
		Object.assign(e.style, { width: '1490px', maxWidth: 'none', minWidth: '0', overflow: 'visible' });
	}
	const r = barOf(doc).getBoundingClientRect();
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
	if (filled === STATES.length) document.body.classList.add('filled');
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
