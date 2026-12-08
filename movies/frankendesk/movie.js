// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// La Frankendesk's movie: working from the mailbox, the ministry movie's
// story in English. Inês Carvalho (Digital policy unit, Joint Office for
// Shared Workplaces) links Anneli Koskinen's mail about the draft hot-desking
// policy to policy case 2026-0421, puts a note, a task and a Deck card on it
// from the mail, moves the card across the Hot-desking policy board, writes
// the policy brief in Euro-Office and sends the decision along an approval
// route in Decidiq. Matteo Ferrante (legal advice) and Lukas Novák (head of
// unit) are signed in when their step reaches them: a browser notification,
// the task under My tasks, the approval from the bell. Today shows the task,
// the note, the card and the decision back. Three windows, one clip each; the
// captions are in captions.<lang>.json. Run it with ./demo movie frankendesk,
// which resets the demo and runs prep.sh first. The scenes click the demo's
// English labels, so the demo runs in English (movie.json's reset).
const path = require('path');
const { execSync } = require('child_process');
const { Movie } = require('../lib/record');

const movie = new Movie(__dirname);
const { base, log } = movie;
const repo = path.join(__dirname, '..', '..');
const caseId = process.env.CASE_ID;

// The case, the mail in Inês's inbox (demos/frankendesk/mail) and the example
// set's Deck board, document type, decision and approval route.
const CASE = '2026-0421';
const SUBJECT = 'Draft hot-desking policy: comments by Friday';
const SEARCH = 'hot-desking';
const BOARD = 'Hot-desking policy';
const DOCTYPE = 'Policy brief';
const DECISION = 'Hot-desking policy for the Joint Office';
const ROUTE = 'Policy brief: legal advice and sign-off';
const NOTE = 'Anneli wants comments on draft 0.3 by Friday, on releasing desks and the quiet rooms in particular.';
const TASK = 'Send Anneli my comments on the hot-desking draft';
const LINE = 'Desk release: a desk that is not used by 10:00 goes back into the booking system.';
// The Deck lists of the board, in the order the card moves through them.
const INCOMING = 'Incoming';
const IN_PROGRESS = 'In progress';
const FOR_DECISION = 'For decision';
const DONE = 'Done';
// The decision's tab with the approval route.
const ROUTE_TAB = /Route and voting/;

// The demo password of an actor: DEMO_PASSWORD (prep.sh passes the demo's
// own when its .env sets one), else movie.json's.
const password = (who) => process.env.DEMO_PASSWORD || movie.config.actors[who].password;
const auth = (who) => 'Basic ' + Buffer.from(`${movie.config.actors[who].user}:${password(who)}`).toString('base64');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A day from today as yyyy-mm-dd, for a date field.
const day = (ahead) => new Date(Date.now() + ahead * 864e5).toISOString().slice(0, 10);

// A field of the mail sidebar's add dialog by its test id: the input itself,
// or the input inside the component that carries the id.
const addField = (page, id) => page.locator(`input[data-testid=${id}], textarea[data-testid=${id}], [data-testid=${id}] input, [data-testid=${id}] textarea`).first();

// A Deck list on the board, and the movie's card in it.
const stack = (page, title) => page.locator(`[data-cy-stack="${title}"]`).first();
const deckCard = (page, title) => stack(page, title).locator('.card', { hasText: SUBJECT }).first();

// Closes a first-visit dialog or tour that may cover the page after a login.
async function dismiss(page) {
  const dialog = page.locator('[role=dialog]:visible');
  if (await movie.appears(dialog, 3000)) {
    await page.keyboard.press('Escape');
    await movie.pause(page, 800);
  }
}

async function signIn(page, who) {
  await page.goto(base + '/login');
  await page.locator('#user').waitFor({ timeout: 60000 });
  await movie.login(page, movie.config.actors[who].user, password(who));
  await movie.settle(page, 6000, 1000);
  await dismiss(page);
}

// Runs occ in the demo's Nextcloud; the output, or '' when it failed.
function occ(args) {
  try {
    return execSync(`DEMO=${movie.config.demo} docker compose exec -T -u www-data nextcloud php occ ${args}`,
      { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 180000 });
  } catch (e) {
    return '';
  }
}

// Off camera: moves the approval route on. OpenRegister's FlowRunWorker
// advances a route; every third call also runs cron.php once (it may collide
// with the demo's own cron, a harmless race in Nextcloud 34).
let advances = 0;
function advance() {
  let jobs = [];
  try {
    jobs = JSON.parse(occ("background-job:list --class='OCA\\OpenRegister\\BackgroundJob\\FlowRunWorker' --output=json") || '[]');
  } catch (e) {
    jobs = [];
  }
  for (const job of jobs) occ(`background-job:execute ${job.id} --force-execute`);
  if (advances++ % 3 === 0 || !jobs.length) {
    try {
      execSync(`DEMO=${movie.config.demo} docker compose exec -T -u www-data nextcloud php cron.php`, { cwd: repo, stdio: 'ignore', timeout: 300000 });
    } catch (e) {
      log('cron run failed, the demo cron runs it too');
    }
  }
}

// Off camera: moves the route on until who has a notification containing
// text, read over the notifications API.
async function waitForNotification(who, text) {
  for (let i = 0; i < 40; i++) {
    advance();
    const res = await fetch(`${base}/ocs/v2.php/apps/notifications/api/v2/notifications?format=json`, {
      headers: { Authorization: auth(who), 'OCS-APIRequest': 'true', Accept: 'application/json' },
    }).catch(() => null);
    const data = res && res.ok ? await res.json().catch(() => ({})) : {};
    const found = ((data.ocs || {}).data || []).find((n) => String(n.subject || '').includes(text));
    if (found) {
      log(`notification for ${who}:`, found.subject);
      return found;
    }
    await sleep(15000);
  }
  throw new Error(`no notification '${text}' for ${who} within ten minutes`);
}

// Off camera: opens a page until locator shows, moving the route on between tries.
async function until(page, open, locator, tries = 10) {
  for (let i = 0; i < tries; i++) {
    await open();
    if (await movie.appears(locator, 20000)) return true;
    advance();
  }
  log('not seen after', tries, 'tries:', String(locator));
  return false;
}

// Inês logs in, opens the mail and links it to the hot-desking policy case.
async function inesMail(page) {
  await movie.step('login', page, async () => {
    await page.goto(base + '/login');
    await page.locator('#user').waitFor({ timeout: 60000 });
    await movie.card(page, 'login.start', 3500);
    await movie.uncard(page);
    await movie.login(page, movie.config.actors.ines.user, password('ines'));
    await movie.settle(page, 6000, 1000);
    await dismiss(page);
    await movie.introduce(page);
  });
  await movie.step('mail', page, async () => {
    // /apps/mail/, not /index.php/apps/mail/: the latter shows an empty Mail.
    await movie.openApp(page, ['Mail', 'E-mail'], base + '/apps/mail/');
    const inbox = page.getByRole('link', { name: /^\s*Inbox/ }).first();
    if (await movie.appears(inbox, 15000)) await inbox.click();
    const mail = page.getByText(SUBJECT).first();
    // The first start fetches the mail in the background.
    if (!(await movie.appears(mail, 60000))) {
      await page.reload();
      await mail.waitFor({ timeout: 60000 });
    }
    await movie.settle(page, 4000, 1000);
    await movie.card(page, 'mail.inbox', 3000);
    await mail.click();
    await movie.settle(page, 5000, 1500);
    await movie.card(page, 'mail.read', 4500);
  });
  await movie.step('link', page, async () => {
    const panel = page.locator('.or-mail-sidebar');
    if (!(await panel.isVisible().catch(() => false))) {
      await page.locator('.or-mail-connections-button').first().click();
    }
    await panel.waitFor({ timeout: 30000 });
    await movie.settle(page, 3000, 1000);
    await movie.card(page, 'link.panel', 3000);
    // One 'Koppelen aan' field searches every kind at once; the matches are
    // grouped per kind, the case group labelled in the reader's language.
    const input = panel.locator('input[data-testid="or-connect-field"]')
      .or(panel.locator('[data-testid="or-connect-field"] input'))
      .first();
    await input.waitFor({ timeout: 30000 });
    await input.scrollIntoViewIfNeeded();
    await input.click();
    await input.pressSequentially(SEARCH, { delay: 110 });
    const hit = panel.getByRole('group', { name: /^\s*(Zaak|Zaken|Case|Cases)\s*$/ })
      .getByRole('option').filter({ hasText: CASE })
      .or(panel.getByRole('option').filter({ hasText: CASE }))
      .first();
    await hit.waitFor({ timeout: 20000 });
    await movie.pause(page, 1200);
    await movie.uncard(page);
    await hit.click();
    await movie.settle(page, 6000, 1500);
    // Linking is a slow request; a click that did not take is tried once more.
    const linked = panel.locator('.or-mail-object-card').filter({ hasText: CASE }).first();
    if (!(await movie.appears(linked, 10000)) && (await hit.isVisible().catch(() => false))) {
      log('the link did not take; clicking the match again');
      await movie.ready(page, { go: () => hit.click(), until: linked });
    }
  });
}

// The card of the case in the mail sidebar, once the link is there.
async function linkedCase(page) {
  const cards = page.locator('.or-mail-sidebar .or-mail-object-card');
  const withId = cards.filter({ hasText: CASE }).first();
  if (await movie.appears(withId, 20000)) return withId;
  await cards.first().waitFor({ timeout: 20000 });
  return cards.first();
}

// The linked card's actions menu entries, in Dutch and English.
const ADD = {
  note: /^\s*(Notitie toevoegen|Add note)\s*$/i,
  task: /^\s*(Taak toevoegen|Add task)\s*$/i,
  card: /^\s*(Kaart toevoegen|Add card)\s*$/i,
};

// Opens the add dialog of kind (note, task or card) on the linked case,
// through the card's one actions menu.
async function openAdd(page, item, kind) {
  const menu = item.locator('[data-testid^=or-mail-card-actions-] button, button[data-testid^=or-mail-card-actions-]')
    .or(item.getByRole('button', { name: /^(Acties voor|Actions for) / }))
    .first();
  await menu.click();
  const entry = page.getByRole('menuitem', { name: ADD[kind] });
  await entry.first().waitFor({ timeout: 15000 });
  await movie.pause(page, 700);
  await entry.first().click();
  await page.locator('[data-testid=or-add-to-item-save]').waitFor({ timeout: 15000 });
  await movie.pause(page, 1000);
}

// Waits until the task dialog has picked its defaults: the signed-in person
// under Toegewezen aan and their first list under Takenlijst.
async function taskDefaults(page) {
  const picked = page.locator('[data-testid=or-add-to-item-list] .vs__selected')
    .or(page.locator('.or-add-to-item-dialog .vs__selected').nth(1))
    .first();
  if (!(await movie.appears(picked, 15000))) log('the task list did not show a default');
}

// Saves the add dialog and waits until it is gone.
async function saveAdd(page) {
  await movie.uncard(page);
  const save = page.locator('[data-testid=or-add-to-item-save]');
  await save.click();
  await save.waitFor({ state: 'hidden', timeout: 30000 }).catch(() => log('the add dialog stayed open'));
  await movie.settle(page, 3000, 1000);
}

// Picks option in an NcSelect of the add dialog, unless it is picked already.
async function pick(page, id, option) {
  const box = page.locator(`[data-testid=${id}]`).first();
  await box.waitFor({ timeout: 15000 });
  if (await box.getByText(option, { exact: true }).count()) return;
  const input = box.locator('input').first();
  await input.click();
  await input.pressSequentially(option.split(' ')[0], { delay: 80 });
  const item = page.locator('.vs__dropdown-menu li').filter({ hasText: option }).first();
  await item.waitFor({ timeout: 15000 });
  await movie.pause(page, 600);
  await item.click();
  await movie.pause(page, 800);
}

// From the mail, Inês puts a note, a task and a Deck card on the case.
async function inesWorksFromMail(page) {
  let item;
  await movie.step('note', page, async () => {
    item = await linkedCase(page);
    await item.scrollIntoViewIfNeeded();
    await movie.card(page, 'link.done', 3500);
    await openAdd(page, item, 'note');
    await movie.card(page, 'note.add', 1500);
    await addField(page, 'or-add-to-item-text').pressSequentially(NOTE, { delay: 25 });
    await movie.pause(page, 1000);
    await saveAdd(page);
  });
  await movie.step('task', page, async () => {
    await openAdd(page, item, 'task');
    await movie.card(page, 'task.add', 1500);
    await taskDefaults(page);
    await movie.card(page, 'task.assign', 3000);
    const title = addField(page, 'or-add-to-item-title');
    await title.click();
    await title.press('Control+A');
    await title.pressSequentially(TASK, { delay: 40 });
    await movie.pause(page, 600);
    await addField(page, 'or-add-to-item-due').fill(day(3));
    await movie.pause(page, 1500);
    await saveAdd(page);
  });
  await movie.step('card', page, async () => {
    await openAdd(page, item, 'card');
    await movie.card(page, 'card.add', 2000);
    await pick(page, 'or-add-to-item-board', BOARD);
    await pick(page, 'or-add-to-item-stack', INCOMING);
    await addField(page, 'or-add-to-item-due').fill(day(7));
    await movie.pause(page, 1500);
    await saveAdd(page);
    await movie.card(page, 'card.done', 3000);
  });
}

// Opens the Hot-desking policy board: Deck from the top bar, then the board by its name.
async function openBoard(page) {
  const url = process.env.BOARD_ID ? `${base}/apps/deck/board/${process.env.BOARD_ID}` : `${base}/apps/deck/`;
  if (!(await stack(page, INCOMING).isVisible().catch(() => false))) await movie.openApp(page, ['Deck', 'Projects'], url);
  if (!(await movie.appears(stack(page, INCOMING), 10000))) {
    await page.getByRole('link', { name: BOARD }).first().click();
    await stack(page, INCOMING).waitFor({ timeout: 60000 });
  }
  await movie.settle(page, 5000, 1500);
}

// Moves the card to another list over the Deck API, when the drag did not.
async function moveByApi(to) {
  const headers = { Authorization: auth('ines'), 'OCS-APIRequest': 'true', 'Content-Type': 'application/json', Accept: 'application/json' };
  const api = `${base}/index.php/apps/deck/api/v1.0/boards`;
  let board = process.env.BOARD_ID;
  if (!board) {
    const boards = await (await fetch(api, { headers })).json();
    board = (boards.find((b) => b.title === BOARD) || {}).id;
  }
  const stacks = await (await fetch(`${api}/${board}/stacks`, { headers })).json();
  const target = stacks.find((s) => s.title === to);
  for (const s of stacks) {
    const card = (s.cards || []).find((c) => c.title === SUBJECT);
    if (card && target) {
      await fetch(`${api}/${board}/stacks/${s.id}/cards/${card.id}/reorder`, {
        method: 'PUT', headers, body: JSON.stringify({ stackId: target.id, order: 0 }),
      });
      return;
    }
  }
  throw new Error(`the card is not on the board, or there is no list ${to}`);
}

// Drags the card from one list to the next, slow enough to follow. Falls back
// to the Deck API and a reload when the card did not land.
async function dragCard(page, from, to) {
  const card = deckCard(page, from);
  await card.waitFor({ timeout: 20000 });
  await card.scrollIntoViewIfNeeded();
  const a = await card.boundingBox();
  const b = await stack(page, to).boundingBox();
  const sx = a.x + a.width / 2;
  const sy = a.y + a.height * 0.7;
  const tx = b.x + b.width / 2;
  const ty = b.y + Math.max(Math.min(b.height - 20, 140), b.height / 2);
  await page.mouse.move(sx, sy, { steps: 10 });
  await movie.pause(page, 400);
  await page.mouse.down();
  await movie.pause(page, 300);
  await page.mouse.move(sx + 8, sy + 8, { steps: 6 });
  await page.mouse.move(tx, ty, { steps: 45 });
  await movie.pause(page, 600);
  await page.mouse.up();
  await movie.settle(page, 3000, 800);
  if (!(await movie.appears(deckCard(page, to), 5000))) {
    log(`the drag to ${to} did not land, moving over the Deck API`);
    await moveByApi(to);
    await page.reload();
    await deckCard(page, to).waitFor({ timeout: 30000 });
    await movie.settle(page, 3000, 800);
  }
  await movie.pause(page, 1200);
}

async function inesDeck(page) {
  await movie.step('deck', page, async () => {
    await openBoard(page);
    await deckCard(page, INCOMING).waitFor({ timeout: 30000 });
    await movie.card(page, 'deck.board', 3500);
    // The card's details show the mail it came from.
    try {
      await deckCard(page, INCOMING).locator('.card-upper').first().click({ timeout: 5000 });
      const sidebar = page.locator('.app-sidebar');
      if (await movie.appears(sidebar, 10000)) {
        await movie.settle(page, 3000, 1000);
        await movie.card(page, 'deck.card', 3500);
        await movie.uncard(page);
        const close = page.locator('.app-sidebar__close').first();
        if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
        await sidebar.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
        await movie.pause(page, 1000);
      }
    } catch (e) {
      log('card details not shown:', e.message.split('\n')[0]);
    }
    await movie.card(page, 'deck.start', 1500);
    await movie.uncard(page);
    await dragCard(page, INCOMING, IN_PROGRESS);
  });
}

// Inês makes the case's policy brief and opens it in Euro-Office.
async function inesOpensBrief(page) {
  await movie.step('case', page, async () => {
    if (!caseId) throw new Error(`prep.sh found no case ${CASE}`);
    await movie.openCase(page, CASE, `${base}/apps/dossiq/cases/${caseId}`, { until: page.getByText(CASE) });
    await movie.settle(page, 5000, 1500);
    await movie.card(page, 'case.open', 3000);
    // The mail's note is on the case: shown when the page has it in view.
    const note = page.getByText(NOTE.slice(0, 40)).first();
    if (await movie.appears(note, 5000)) {
      await note.scrollIntoViewIfNeeded().catch(() => {});
      await movie.card(page, 'case.note', 3000);
      await page.evaluate(() => window.scrollTo(0, 0));
    } else {
      log('the note is not on the case page');
    }
  });
  await movie.step('document-open', page, async () => {
    // Only the case page's own tabs: the top bar has a 'Files' link too.
    const tab = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /^\s*(Documents|Files)/ }).first();
    if (await movie.appears(tab, 10000)) {
      await tab.click();
    } else {
      await page.goto(`${base}/apps/dossiq/cases/${caseId}?_tab=case-files`);
    }
    // A new policy brief from the document type's starting document, which
    // the example set gives the beleidsnota case type.
    const make = page.getByRole('button', { name: /^\s*New document\s*$/ }).first();
    await make.waitFor({ timeout: 30000 });
    await movie.settle(page, 3000, 1000);
    await movie.card(page, 'document.open', 3000);
    await movie.uncard(page);
    await make.click();
    const dialog = page.locator('[role=dialog]').last();
    const types = dialog.locator('[data-testid=starting-document-type]');
    await types.first().waitFor({ timeout: 30000 });
    // The type whose label holds DOCTYPE, also when the label arrives as the
    // raw translations ({"en":"Policy brief","nl":"Beleidsnotitie"}); else
    // the second type, the brief in the example set's order.
    let type = types.filter({ hasText: new RegExp(DOCTYPE) }).first();
    if (!(await type.count())) {
      log(`no document type '${DOCTYPE}'; types: ${(await types.allTextContents()).map((x) => x.trim()).join(' | ')}`);
      type = types.nth((await types.count()) > 1 ? 1 : 0);
    }
    const radio = type.locator('input[type=radio]');
    await type.locator('label').first().click({ timeout: 3000 }).catch(() => {});
    if (!(await radio.isChecked().catch(() => false))) await radio.evaluate((el) => el.click()).catch(() => {});
    await movie.pause(page, 1000);
    await movie.card(page, 'document.type', 3000);
    await movie.uncard(page);
    await dialog.locator('[data-testid=starting-document-make]').click();
  });
}

// Off camera: waits until Euro-Office shows its toolbar. A cold editor has
// taken minutes after a reset; one reload when it does not come.
async function waitForEditor(page) {
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 180; i++) {
      await movie.pause(page, 1000);
      const editor = page.frames().find((f) => f.name() === 'frameEditor');
      const ready = editor && await editor.evaluate(() => !!document.querySelector('#toolbar .tabs, .toolbar .ribtab, #id-toolbar-full') && ![...document.querySelectorAll('.asc-loadmask, .asc-loadmask-body, #loadmask, .loadmask')].some((el) => el.offsetParent !== null) && ![...document.querySelectorAll('div, span')].some((el) => el.offsetParent !== null && el.children.length === 0 && /(wordt geladen|Loading document|Document laden)/i.test(el.textContent || ''))).catch(() => false);
      if (ready) {
        await movie.pause(page, 800);
        await movie.hideEditorTips(editor);
        // The recording lags a few tenths of a second: the next shot starts after the tips are gone on screen too.
        await movie.pause(page, 1000);
        return editor;
      }
    }
    log('the editor did not show its toolbar, reloading');
    await page.reload();
  }
  throw new Error('the editor did not open');
}

async function inesWritesBrief(page, editor) {
  await movie.step('document', page, async () => {
    await movie.pause(page, 1500);
    // The editor's first-visit tips and notices.
    await movie.hideEditorTips(editor);
    await movie.card(page, 'document.editor', 3000);
    await movie.uncard(page);
    await page.mouse.click(800, 450);
    await movie.pause(page, 600);
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type(LINE, { delay: 50 });
    await movie.pause(page, 800);
    await movie.card(page, 'document.typed', 3500);
  });
}

// Inês sends the decision on the brief along the approval route. Returns
// the decision's address.
async function inesSendsDecision(page) {
  let url = '';
  await movie.step('decision', page, async () => {
    await movie.openApp(page, ['Decidiq', 'Decision-making'], `${base}/apps/decidiq/`);
    await dismiss(page);
    const nav = page.getByRole('link', { name: /^\s*Decisions\s*$/ }).first();
    if (await movie.appears(nav, 20000)) {
      await nav.click();
    } else {
      await page.goto(`${base}/apps/decidiq/decisions`);
    }
    // The title cell is narrow and clips the title, so the row's link is
    // clicked; the row is found by the start of the title.
    const row = page.locator('tr, [role=row]').filter({ hasText: DECISION.slice(0, 20) }).first();
    await row.waitFor({ timeout: 30000 });
    await movie.settle(page, 3000, 1000);
    await movie.card(page, 'decision.list', 3000);
    const link = row.locator('a.cn-table-row__link').or(row.locator('a')).first();
    if (await link.count()) {
      await link.click({ force: true });
    } else {
      await row.click({ position: { x: 120, y: 15 } });
    }
    const tab = page.getByRole('tab', { name: ROUTE_TAB }).or(page.getByRole('link', { name: ROUTE_TAB })).first();
    await tab.waitFor({ timeout: 30000 });
    await movie.settle(page, 4000, 1500);
    url = page.url();
    await movie.card(page, 'decision.open', 3000);
    await tab.click();
    const send = page.locator('[data-testid=decision-send-for-approval]').or(page.getByRole('button', { name: 'Send for approval' })).first();
    await send.waitFor({ timeout: 30000 });
    await movie.settle(page, 3000, 1000);
    await movie.card(page, 'decision.route', 3000);
    await movie.uncard(page);
    await send.click();
    const confirm = page.locator('[data-testid=send-for-approval-send]');
    await confirm.waitFor({ timeout: 20000 });
    const route = page.getByText(ROUTE).last();
    await route.waitFor({ timeout: 20000 });
    await movie.pause(page, 1000);
    await route.click();
    await movie.card(page, 'decision.send', 3000);
    await movie.uncard(page);
    await confirm.click();
    await confirm.waitFor({ state: 'hidden', timeout: 30000 }).catch(() => log('the send dialog stayed open'));
    await movie.settle(page, 5000, 1500);
    await movie.card(page, 'decision.sent', 3500);
  });
  return url;
}

// Opens the decision on its Route and voting tab.
async function openRoute(page, url) {
  await page.goto(url);
  const tab = page.getByRole('tab', { name: ROUTE_TAB }).or(page.getByRole('link', { name: ROUTE_TAB })).first();
  if (await movie.appears(tab, 30000)) await tab.click();
  await movie.settle(page, 4000, 1000);
}

// An approver signs in and approves the step from the notification.
// Matteo and Lukas sign in before the brief reaches them, and wait on Today.
async function signsInFirst(page, who, scene) {
  await movie.step(`${scene}-login`, page, async () => {
    await signIn(page, who);
    await movie.introduce(page);
  });
}

// The route reaches who: the browser notification, the task on Today, then
// the approval from the bell.
async function notified(page, who, scene, found) {
  await movie.step(`${scene}-notified`, page, async () => {
    await movie.notify(page, { title: found.subject, body: found.message || '' });
    await movie.card(page, `${scene}.notified`, 2500);
    await movie.uncard(page);
    const tasks = page.getByText('My tasks', { exact: true }).first();
    await movie.openApp(page, ['Today', 'Launchpad', 'Home'], `${base}/apps/launchpad/`, { until: tasks, timeout: 15000 });
    if (await movie.appears(tasks, 15000)) {
      await tasks.scrollIntoViewIfNeeded();
      await movie.card(page, `${scene}.task`, 3000);
      await movie.uncard(page);
    }
  });
}

async function approve(page, who, scene, text, signedIn = false) {
  if (!signedIn) await signsInFirst(page, who, scene);
  await movie.step(scene, page, async () => {
    const bell = page.getByRole('button', { name: /^\s*Notifications/ }).or(page.locator('.notifications-button')).first();
    await bell.waitFor({ timeout: 30000 });
    await movie.card(page, `${scene}.bell`, 3000);
    await movie.uncard(page);
    await bell.click();
    const item = page.locator('.notification').filter({ hasText: text }).first();
    await item.waitFor({ timeout: 30000 });
    await movie.pause(page, 1500);
    await movie.card(page, `${scene}.open`, 3000);
    await movie.uncard(page);
    await item.getByRole('button', { name: 'Approve' }).or(item.getByRole('link', { name: 'Approve' })).first().click();
    await movie.settle(page, 5000, 1500);
    await movie.card(page, `${scene}.done`, 3000);
  });
}

// Opens Lukas's Digital policy unit page in Launchpad.
async function openTeamPage(page) {
  await page.goto(`${base}/apps/launchpad/`);
  await movie.settle(page, 6000, 500);
  const widget = page.getByText('Decisions of the unit', { exact: true }).first();
  if (await movie.appears(widget, 8000)) return;
  const tab = page.getByRole('link', { name: /Digital policy unit/ }).or(page.getByRole('tab', { name: /Digital policy unit/ })).or(page.getByRole('button', { name: /Digital policy unit/ })).first();
  if (await movie.appears(tab, 5000)) {
    await tab.click();
    await movie.settle(page, 6000, 500);
  }
}

(async () => {
  let failed = false;
  try {
    const ines = await movie.actor('ines');
    await movie.shot('ines', () => inesMail(ines));
    await movie.shot('ines', () => inesWorksFromMail(ines));
    await movie.shot('ines', () => inesDeck(ines));
    await movie.shot('ines', () => inesOpensBrief(ines));
    // The editor's start stays out of the movie.
    const editor = await waitForEditor(ines);
    await movie.shot('ines', () => inesWritesBrief(ines, editor));
    await movie.shot('ines', () => movie.step('deck-decision', ines, async () => {
      await openBoard(ines);
      await movie.card(ines, 'deck.decision', 2000);
      await movie.uncard(ines);
      await dragCard(ines, IN_PROGRESS, FOR_DECISION);
    }));
    // Matteo is signed in and at work before the brief reaches him.
    const matteo = await movie.actor('matteo');
    await movie.shot('matteo', () => signsInFirst(matteo, 'matteo', 'advice'));
    const decisionUrl = await movie.shot('ines', () => inesSendsDecision(ines));

    const forMatteo = await waitForNotification('matteo', 'Legal advice');
    await movie.shot('matteo', () => notified(matteo, 'matteo', 'advice', forMatteo));
    await movie.shot('matteo', () => approve(matteo, 'matteo', 'advice', 'Legal advice', true));

    // Lukas is signed in too before the sign-off reaches him.
    const lukas = await movie.actor('lukas');
    await movie.shot('lukas', () => signsInFirst(lukas, 'lukas', 'decide'));
    const forLukas = await waitForNotification('lukas', 'Sign-off');
    await movie.shot('lukas', () => notified(lukas, 'lukas', 'decide', forLukas));
    await movie.shot('lukas', () => approve(lukas, 'lukas', 'decide', 'Sign-off', true));

    // Off camera: the route records Lukas's sign-off, then Inês's decision page shows it.
    advance();
    await until(ines, () => openRoute(ines, decisionUrl), ines.getByText(/\b2 of 2\b/), 6);
    await movie.shot('ines', async () => {
      await movie.step('decision-done', ines, async () => {
        await movie.card(ines, 'decision.done', 4000);
      });
      await movie.step('deck-done', ines, async () => {
        await openBoard(ines);
        await movie.card(ines, 'deck.done', 2000);
        await movie.uncard(ines);
        await dragCard(ines, FOR_DECISION, DONE);
      });
    });

    // Off camera: Today, until the decision shows there as adopted.
    await until(ines, async () => { await ines.goto(`${base}/apps/launchpad/`); await movie.settle(ines, 6000, 500); },
      ines.getByText('Adopted'), 5);
    await movie.shot('ines', () => movie.step('today', ines, async () => {
      await movie.settle(ines, 3000, 1000);
      await dismiss(ines);
      await movie.card(ines, 'today.start', 3000);
      for (const [title, key] of [['My tasks', 'today.tasks'], ['My notes', 'today.notes'], [BOARD, 'today.deck'], ['My papers for decision', 'today.decisions']]) {
        const widget = ines.getByText(title, { exact: true }).first();
        if (await movie.appears(widget, 10000)) {
          await widget.scrollIntoViewIfNeeded().catch(() => {});
        } else {
          log('widget not seen:', title);
        }
        await movie.card(ines, key, 3500);
      }
    }));

    await until(lukas, () => openTeamPage(lukas), lukas.getByText('Decisions of the unit'), 3);
    await movie.shot('lukas', () => movie.step('team', lukas, async () => {
      await dismiss(lukas);
      const widget = lukas.getByText('Decisions of the unit', { exact: true }).first();
      await widget.scrollIntoViewIfNeeded().catch(() => {});
      await movie.settle(lukas, 3000, 1000);
      await movie.card(lukas, 'team.decisions', 3500);
      movie.poster(lukas);
      await movie.card(lukas, 'team.end', 5000);
    }));
  } catch (e) {
    failed = true;
    log('stopped', e.message.split('\n')[0]);
    await movie.snapshot('stopped');
  }
  await movie.finish();
  process.exit(failed ? 1 : 0);
})();
