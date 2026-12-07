// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The ministry stage (index.html): preloads every state of one actor's half of the film in its own
// frame, fills each board with the demo's seed, and wires the board's own controls so that a click
// shows the next state. The seed text is the film's fixtures, design-system
// preview/films/op-connect/story.js (copied to ds/ by stage-boards.sh, loaded by index.html), as the
// storyboard uses them: the Ministerie van Voorbeeldzaken in the rijkshuisstijl, the rijk look (square
// cards and panels, 4 px buttons and fields). ?lang=nl writes the story text in Dutch.
'use strict';

const params = new URLSearchParams(location.search);
const WHO = params.get('as') === 'jesse' ? 'jesse' : 'wouter';
// ?lang=nl: the Dutch film's story text (story.js NL_RULES) over every state; the controls stay English.
const LANG = params.get('lang') === 'nl' ? 'nl' : 'en';
const S = window.OP_CONNECT_STORY;
const { STORY } = S;
const BOARDS = 'ds/preview/screens/boards/';
const LOOK = '.html?ds=' + STORY.look.ds + '&look=' + STORY.look.look;
const ORG = STORY.org;
const THREAD = STORY.thread.subject;
const BOARD = STORY.deck.board;

// One actor's states, in the order the film shows them. inset: the board draws its screen inside a
// captioned frame, so the frame is laid out 1440 wide and cropped to the screen.
const STATES = {
	wouter: [
		{ name: 'dashboard', board: 'TbShell', inset: true },
		{ name: 'inbox', board: 'MlInbox' },
		{ name: 'thread', board: 'MlLinkWorkPackage' },
		{ name: 'link', board: 'MlLinkWorkPackage' },
		{ name: 'linked', board: 'MlThread' },
		{ name: 'deckcard', board: 'MlDeckCardFromMail', inset: true },
		{ name: 'deck', page: 'deck.html?as=wouter&lang=' + LANG },
	],
	jesse: [
		{ name: 'workpackages', board: 'OpWorkPackages', actor: 'jesse' },
		{ name: 'workpackage', board: 'OpWorkPackageNextcloud', actor: 'jesse' },
		{ name: 'deck', page: 'deck.html?as=jesse&lang=' + LANG },
		{ name: 'reflected', board: 'OpWorkPackageNextcloud', actor: 'jesse', state: 'done' },
	],
}[WHO];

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

/** The stage's own styles in a board: no scrollbars, no gallery language switch, the toast. The look
 *  (rijk) and the design system come from the board's address (?ds=rijkshuisstijl&look=rijk). */
function stageStyle(doc) {
	const st = doc.createElement('style');
	st.textContent = 'html, body { overflow: hidden !important } .kit-lang { display: none !important }'
		+ ' .stage-toast { position: fixed; left: 50%; bottom: 32px; transform: translateX(-50%); z-index: 50; display: flex; align-items: center; gap: 12px;'
		+ ' padding: 12px 18px; font-family: var(--sc-font, inherit); background: var(--sc-work-ink, #1b1c1d); color: #fff; font-size: 15px; font-weight: 600; box-shadow: 0 8px 24px rgba(27,28,29,.24); border-radius: var(--sc-radius, 4px) }';
	doc.head.appendChild(st);
}
/** A drawn page (deck.html) takes the look a board has. */
function rijkLook(doc) {
	const html = doc.documentElement;
	html.setAttribute('data-sc-look', STORY.look.look);
	new doc.defaultView.MutationObserver(() => {
		if (html.getAttribute('data-sc-look') !== STORY.look.look) html.setAttribute('data-sc-look', STORY.look.look);
	}).observe(html, { attributes: true, attributeFilter: ['data-sc-look'] });
}
/** The board's links go nowhere: the stage decides what a click shows. */
function quietLinks(doc) {
	// Nothing scrolls the screen, not even a click on a control near its foot.
	doc.defaultView.addEventListener('scroll', () => { if (doc.defaultView.scrollY || doc.defaultView.scrollX) doc.defaultView.scrollTo(0, 0); });
	for (const e of doc.querySelectorAll('*')) e.addEventListener('scroll', () => { if (e.scrollTop) e.scrollTop = 0; });
	doc.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href]')) e.preventDefault(); }, true);
}
/** Lieke's last message, whole (the board's body ends in a link and a question about another bug), marked
 *  for the recorder. */
function lastMessage(doc) {
	const p = [...doc.querySelectorAll('p')].find((e) => e.textContent.includes('workaround'));
	if (p) { p.textContent = STORY.thread.last; p.dataset.last = '1'; }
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
		// The Tasks widget is OpenProject's: the work packages Wouter follows, #58412 first.
		setLeaf(doc, 'Tasks', 'OpenProject', 1);
		setLeaf(doc, 'Upcoming work packages, assigned to you', 'Work packages you follow');
		S.patchText(doc, [
			['Prepare the Kamerbrief Wdto', STORY.project.workPackage.subject],
			['#58455', '#58412'],
			['from the mail of Annemiek Vos', 'in progress, Jesse Kramer'],
			['Tue 13 Oct', 'Thu 19 Nov'],
			[STORY.deck.card, 'Internetconsultatie Wdto, fase 1'],
			['#58441', '#58390'],
			['from the mail of Lieke Brouwer', 'in review, Jesse Kramer'],
			['Thu 15 Oct', 'Fri 23 Oct'],
			['Closed just now from the dashboard', 'closed yesterday'],
			// Lieke's thread is the newest unread mail.
			['Annemiek Vos', STORY.people.lieke.name],
			['Kamervragen Wdto: draft answers', THREAD],
		]);
		setLeaf(doc, 'AV', 'LB');
		setLeaf(doc, '07:00', '06:00', 1);
		const types = leaves(doc, 'TASK');
		for (const t of [types[0], types[1]]) if (t) { t.textContent = 'PHASE'; t.style.color = 'var(--sc-primary, #154273)'; }
		const wp = leaf(doc, '#58412');
		const row = wp && wp.closest('li, label, [role="listitem"]');
		if (row) row.dataset.wp = '58412';
		on(leaf(doc, 'Open the inbox') && leaf(doc, 'Open the inbox').closest('a, button'), () => show('inbox'));
		const mail = leaf(doc, THREAD);
		on(mail && mail.closest('a, li, button'), () => show('inbox'));
		appsMenu(doc, (app) => ({ Mail: 'inbox', Deck: 'deck' })[app]);
	},
	inbox(doc) {
		const subject = leaf(doc, THREAD);
		const li = subject && subject.closest('li');
		if (!li) return;
		// Unread, as the other unread rows: the dot, the bold sender and subject, the time in ink.
		const a = li.querySelector('a');
		const dot = a.firstElementChild && a.firstElementChild.firstElementChild;
		if (dot) dot.style.background = 'var(--sc-primary, #154273)';
		const name = leaf(li, STORY.people.lieke.name);
		if (name) name.style.fontWeight = '700';
		subject.style.fontWeight = '600';
		const time = leaf(li, '06:00');
		if (time) Object.assign(time.style, { fontWeight: '600', color: 'var(--sc-work-ink, #1b1c1d)' });
		// Not linked yet: no work package chip.
		const chip = leaf(li, 'PHASE');
		if (chip && chip.parentElement) chip.parentElement.remove();
		newestFirst(doc);
		li.dataset.thread = THREAD;
		on(a, () => show('thread'));
		appsMenu(doc, (app) => ({ Deck: 'deck' })[app]);
	},
	thread(doc) {
		lastMessage(doc);
		const main = doc.querySelector('main');
		const aside = main && main.parentElement.lastElementChild;
		if (aside && aside !== main) aside.style.display = 'none';
		const button = [...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Link to work package');
		on(button, () => show('link'));
	},
	link(doc) {
		lastMessage(doc);
		const input = [...doc.querySelectorAll('input')].find((i) => i.value === STORY.thread.typed || i.value === '58231' || i.value === '58412');
		const id = [...leaves(doc, '#58412')].find((e) => e.closest('main') === null);
		const result = id && id.closest('a, button, li, [role="option"]');
		// The results show once Wouter has typed: the project's heading and the work package.
		const heading = [...doc.querySelectorAll('*')].find((e) => /^in implementatie wdto$/i.test(own(e)));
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
		// The same thread the viewer just linked: the two collapsed messages and Lieke's last one
		// open, as on the link state. MlThread draws more in between; they go, so nothing jumps
		// when the panel becomes the work package.
		hideBetween(doc);
		newestFirst(doc);
		// Wouter linked it a moment ago.
		setLeaf(doc, STORY.people.wouter.name + ', 8 Oct', STORY.people.wouter.name + ', today');
		// The message menu of Lieke's last message, with the items MlDeckCardFromMail draws in it.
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
		hideBetween(doc);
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
			toast(frames.linked.contentDocument, 'Card created in ' + BOARD + ', ' + (LANG === 'nl' ? S.NL.lists[0] : STORY.deck.lists[0]));
		});
		const cancel = [...doc.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Cancel');
		on(cancel, () => show('linked'));
	},
	deck(doc) {
		// The bar of the half's other screens, with the theme's variables and fonts, named Deck.
		const src = (WHO === 'jesse' ? frames.workpackage : frames.linked).contentDocument;
		const root = src.documentElement.style;
		for (let i = 0; i < root.length; i++) doc.documentElement.style.setProperty(root[i], root.getPropertyValue(root[i]));
		for (const node of src.head.querySelectorAll('style, link[rel="stylesheet"]')) {
			if (node.tagName === 'LINK' && !/^https:/.test(node.getAttribute('href') || '')) continue;
			doc.head.appendChild(doc.importNode(node, true));
		}
		rijkLook(doc);
		stageStyle(doc);
		quietLinks(doc);
		const bar = barOf(src);
		if (!bar) return;
		const copy = doc.importNode(bar, true);
		Object.assign(copy.style, { position: 'absolute', left: 0, top: 0, width: '1440px', boxSizing: 'border-box', zIndex: 20 });
		doc.body.prepend(copy);
		const brand = copy.querySelector('[data-sc-org]');
		if (brand && brand.parentElement) { setLeaf(brand.parentElement, 'Mail', 'Deck'); setLeaf(brand.parentElement, 'OpenProject', 'Deck'); }
		for (const e of copy.querySelectorAll('input')) e.placeholder = 'Search cards, boards or #work package';
		appsMenu(doc, (app) => (WHO === 'jesse' ? { 'Work packages': 'reflected' } : { Mail: 'linked' })[app]);
	},
	workpackages(doc) {
		// #58441 is the Deck card's request as a task on the sample list: here it is another task.
		S.patchText(doc, [[STORY.deck.card, 'Kamer agenda for the Wdto debate']]);
		const id = leaves(doc, '#58412')[0];
		if (id) {
			const row = id.closest('tr, [role="row"], li') || id;
			row.dataset.wp = '58412';
			on(id.closest('a') || id, () => show('workpackage'));
		}
	},
	workpackage(doc) {
		nextcloudGroup(doc);
		appsMenu(doc, (app) => ({ Deck: 'deck' })[app]);
	},
	reflected(doc) {
		// story.js state=done: the Deck row reads Done, the move is the latest activity.
		nextcloudGroup(doc);
		appsMenu(doc, (app) => ({ Deck: 'deck' })[app]);
	},
};

/** Lieke's conversation is the newest (06:00): at the top of the list, Annemiek's after it at 05:40. */
function newestFirst(doc) {
	const subject = leaves(doc, THREAD).find((e) => e.closest('li'));
	const li = subject && subject.closest('li');
	if (!li) return;
	li.parentElement.prepend(li);
	const av = leaves(doc, 'Annemiek Vos').find((e) => e.closest('li'));
	if (av) setLeaf(av.closest('li'), '07:00', '05:40');
}

/** The messages MlThread draws between the two collapsed ones and Lieke's last: Jesse's and the 10 Oct rows. */
function hideBetween(doc) {
	const jesse = holding(doc, 'Attached the milestone planning for phase 2');
	const between = jesse && jesse.closest('button, article');
	if (between) between.style.display = 'none';
	for (const r of doc.querySelectorAll('main button')) {
		if ([...r.querySelectorAll('span')].some((e) => own(e) === '10 Oct')) r.style.display = 'none';
	}
}

/** The right column's Nextcloud group, named for the recorder; its Deck row too. */
function nextcloudGroup(doc) {
	const mail = leaves(doc, 'Mail').find((e) => e.getBoundingClientRect().left > 1000);
	let group = mail;
	while (group && !(group.textContent.includes('Deck') && group.textContent.includes('Mail') && group.getBoundingClientRect().height > 120)) group = group.parentElement;
	if (group) group.classList.add('attributes-group--nextcloud');
	const deck = leaves(doc, 'Deck').find((e) => e.getBoundingClientRect().left > 1000);
	if (deck && deck.parentElement) deck.parentElement.classList.add('deck');
}

function common(doc, state) {
	stageStyle(doc);
	S.patch(doc, { actor: state.actor, state: state.state });
	quietLinks(doc);
}

// ---- The frames -----------------------------------------------------------------------------

function show(name) {
	const next = frames[name];
	if (!next || current === next) return;
	for (const f of Object.values(frames)) f.classList.toggle('on', f === next);
	current = next;
	window.stage.state = name;
	document.title = ORG + ': ' + name;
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
		common(doc, state);
		if (state.inset) crop(iframe, doc);
	}
	FILL[state.name](doc);
	// The Dutch film: the story text in Dutch, after the fill has found its English anchors.
	if (LANG === 'nl' && !state.page) S.patchText(doc, S.NL_RULES);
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
	iframe.src = state.page || BOARDS + state.board + LOOK;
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
