// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The ministry movie: working from the mailbox. Wouter Dijkstra (policy
// officer, Ministerie van Voorbeeldzaken) links a mail from the Koepel
// Digitale Gemeenten to the Wdto policy note case, puts a note, a task and a
// Deck card on it from the mail, moves the card across the Wdto board, writes
// in the policy note in Euro-Office and sends the note along an approval
// route in Decidiq. Daan Mulder (legal) and Hans Koster (head of department)
// approve their steps from a notification, and Vandaag shows the task, the
// card and the decision back. Three windows, one clip each; the captions are
// in captions.<lang>.json. Run it with ./demo movie ministry, which resets the
// demo and runs prep.sh first. The scenes click the demo's Dutch labels, so
// the demo runs in Dutch (movie.json's reset) whatever the caption language.
const path = require('path');
const { execSync } = require('child_process');
const { Movie } = require('../lib/record');

const movie = new Movie(__dirname);
const { base, log } = movie;
const repo = path.join(__dirname, '..', '..');
const caseId = process.env.CASE_ID;

// The case, the mail in Wouter's inbox (demos/ministry/mail) and the example
// set's Deck board, document, decision and approval route.
const CASE = 'MVZ-2026-4021';
// Its title, as Dossiq's Mijn werk lists it under Verder werken (no number there).
const CASE_TITLE = 'Nota hoofdlijnen Wetsvoorstel digitale toegang overheidsdiensten (Wdto)';
const SUBJECT = 'Gemeenten die de Wdto eerder kunnen invoeren';
const BOARD = 'Wet digitale toegang overheid';
const NOTA = 'Nota hoofdlijnen Wdto v3';
const DECISION = 'Nota hoofdlijnen Wet digitale toegang overheid';
const ROUTE = 'Nota: juridisch advies en vaststelling';
const NOTE = 'Koepel: 41 gemeenten kunnen eerder aansluiten. Vraagt om een startbijdrage en het concept van de nota.';
const TASK = 'Koepel antwoorden over de startbijdrage';
const ADVICE = 'Juridisch akkoord. De nota past binnen de Wdto; let op de termijn voor de koepel.';
const LINE = 'Vroege aansluiters: 41 gemeenten in drie regio\'s kunnen de Wdto eerder invoeren.';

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

// Signs in: the typing on camera, the load and a first-visit dialog off camera.
async function signIn(page, who) {
  await movie.visit(page, base + '/login', { until: page.locator('#user'), timeout: 60000 });
  await page.locator('#user').waitFor({ timeout: 60000 });
  await movie.login(page, movie.config.actors[who].user, password(who));
  await movie.ready(page, { go: () => dismiss(page) });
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

// Wouter logs in, opens the mail and links it to the Wdto case.
async function wouterMail(page) {
  await movie.step('login', page, async () => {
    await movie.visit(page, base + '/login', { until: page.locator('#user'), timeout: 60000 });
    await page.locator('#user').waitFor({ timeout: 60000 });
    await movie.card(page, 'login.start');
    await movie.uncard(page);
    await movie.login(page, movie.config.actors.wouter.user, password('wouter'));
    await movie.ready(page, { go: () => dismiss(page) });
    await movie.introduce(page);
  });
  await movie.step('mail', page, async () => {
    // Off camera until the inbox shows the mail: Mail's empty reader pane
    // ('Selecteer een gesprek') is no part of the story.
    const inbox = page.getByRole('link', { name: /^\s*Postvak in/ }).first();
    const mail = page.getByText(SUBJECT).first();
    // /apps/mail/, not /index.php/apps/mail/: the latter shows an empty Mail.
    await movie.openApp(page, ['Mail', 'E-mail'], base + '/apps/mail/');
    await movie.ready(page, {
      go: async () => {
        if (await movie.appears(inbox, 15000)) await inbox.click();
        // The first start fetches the mail in the background.
        if (!(await movie.appears(mail, 60000))) {
          await page.reload();
          await mail.waitFor({ timeout: 60000 });
        }
      },
    });
    // The pointer glides to the mail and opens it at once; both captions
    // stand on the opened mail, not on the empty reader pane.
    await movie.ready(page, { go: () => mail.click() });
    await movie.card(page, 'mail.inbox');
    await movie.card(page, 'mail.read');
  });
  await movie.step('link', page, async () => {
    const panel = page.locator('.or-mail-sidebar');
    await movie.ready(page, {
      go: async () => {
        if (!(await panel.isVisible().catch(() => false))) await page.locator('.or-mail-connections-button').first().click();
      },
      until: panel,
    });
    await panel.waitFor({ timeout: 30000 });
    await movie.card(page, 'link.panel');
    // One 'Koppelen aan' field searches every kind at once; the matches are
    // grouped per kind, the case group labelled in the reader's language.
    const input = panel.locator('input[data-testid="or-connect-field"]')
      .or(panel.locator('[data-testid="or-connect-field"] input'))
      .first();
    await input.waitFor({ timeout: 30000 });
    await input.scrollIntoViewIfNeeded();
    await input.click();
    await input.pressSequentially('Wdto', { delay: 110 });
    const hit = panel.getByRole('group', { name: /^\s*(Zaak|Zaken|Case|Cases)\s*$/ })
      .getByRole('option').filter({ hasText: CASE })
      .or(panel.getByRole('option').filter({ hasText: CASE }))
      .first();
    await hit.waitFor({ timeout: 20000 });
    await movie.pause(page, 1200);
    await movie.uncard(page);
    await movie.ready(page, { go: () => hit.click() });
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

// From the mail, Wouter puts a note, a task and a Deck card on the case.
async function wouterWorksFromMail(page) {
  let item;
  await movie.step('note', page, async () => {
    item = await linkedCase(page);
    await item.scrollIntoViewIfNeeded();
    await movie.card(page, 'link.done');
    await openAdd(page, item, 'note');
    await movie.card(page, 'note.add', 1500);
    await addField(page, 'or-add-to-item-text').pressSequentially(NOTE, { delay: 25 });
    await movie.pause(page, 1000);
    await saveAdd(page);
  });
  await movie.step('task', page, async () => {
    await openAdd(page, item, 'task');
    await movie.card(page, 'task.add', 1500);
    // The dialog picks its defaults off camera.
    await movie.ready(page, { until: () => taskDefaults(page) });
    await movie.card(page, 'task.assign');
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
    await pick(page, 'or-add-to-item-stack', 'Binnengekomen');
    await addField(page, 'or-add-to-item-due').fill(day(7));
    await movie.pause(page, 1500);
    await saveAdd(page);
    await movie.card(page, 'card.done');
  });
}

// Opens the Wdto board: Deck from the top bar, then the board by its name.
async function openBoard(page) {
  const url = process.env.BOARD_ID ? `${base}/apps/deck/board/${process.env.BOARD_ID}` : `${base}/apps/deck/`;
  if (!(await stack(page, 'Binnengekomen').isVisible().catch(() => false))) await movie.openApp(page, ['Deck', 'Projecten'], url);
  await movie.ready(page, {
    go: async () => {
      if (!(await movie.appears(stack(page, 'Binnengekomen'), 10000))) {
        await page.getByRole('link', { name: BOARD }).first().click();
        await stack(page, 'Binnengekomen').waitFor({ timeout: 60000 });
      }
    },
  });
}

// Moves the card to another list over the Deck API, when the drag did not.
async function moveByApi(to) {
  const headers = { Authorization: auth('wouter'), 'OCS-APIRequest': 'true', 'Content-Type': 'application/json', Accept: 'application/json' };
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
    await movie.ready(page, { go: () => page.reload(), until: deckCard(page, to) });
    await deckCard(page, to).waitFor({ timeout: 30000 });
  }
  // The card in its new list.
  await movie.look(page, 1200);
}

async function wouterDeck(page) {
  await movie.step('deck', page, async () => {
    await openBoard(page);
    await deckCard(page, 'Binnengekomen').waitFor({ timeout: 30000 });
    await movie.card(page, 'deck.board');
    // The card's details show the mail it came from.
    try {
      const sidebar = page.locator('.app-sidebar');
      await movie.ready(page, { go: () => deckCard(page, 'Binnengekomen').locator('.card-upper').first().click({ timeout: 5000 }), until: sidebar, timeout: 10000 });
      if (await sidebar.isVisible().catch(() => false)) {
        await movie.card(page, 'deck.card');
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
    await dragCard(page, 'Binnengekomen', 'In behandeling');
  });
}

// Wouter opens the case's policy note in Euro-Office.
async function wouterOpensNota(page) {
  await movie.step('case', page, async () => {
    if (!caseId) throw new Error(`prep.sh found no case ${CASE}`);
    await movie.openCase(page, CASE, `${base}/apps/dossiq/cases/${caseId}`, { names: [CASE_TITLE], until: page.getByText(CASE) });
    await movie.card(page, 'case.open');
    // The mail's note is on the case: shown when the page has it in view.
    const note = page.getByText(NOTE.slice(0, 40)).first();
    if (await movie.appears(note, 5000)) {
      await note.scrollIntoViewIfNeeded().catch(() => {});
      await movie.card(page, 'case.note');
      await page.evaluate(() => window.scrollTo(0, 0));
    } else {
      log('the note is not on the case page');
    }
  });
  await movie.step('document-open', page, async () => {
    const tab = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /^\s*(Documenten|Bestanden)/ }).first();
    // A new nota from the case type's template (beleidsnota 1.2.0).
    const make = page.getByRole('button', { name: /^\s*Nieuw document\s*$/ }).first();
    await movie.ready(page, {
      go: async () => {
        if (await movie.appears(tab, 10000)) await tab.click();
        else await page.goto(`${base}/apps/dossiq/cases/${caseId}?_tab=case-files`);
      },
      until: make,
    });
    await make.waitFor({ timeout: 30000 });
    await movie.card(page, 'document.open');
    await movie.uncard(page);
    await make.click();
    const dialog = page.locator('[role=dialog]').last();
    const type = dialog.getByText(/^\s*Nota\s*$/).first();
    await type.waitFor({ timeout: 30000 });
    await type.click().catch(() => {});
    await movie.pause(page, 1000);
    await movie.card(page, 'document.type');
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

async function wouterWritesNota(page, editor) {
  await movie.step('document', page, async () => {
    await movie.pause(page, 1500);
    // The editor's first-visit tips and notices.
    await movie.hideEditorTips(editor);
    await movie.card(page, 'document.editor');
    await movie.uncard(page);
    await page.mouse.click(800, 450);
    await movie.pause(page, 600);
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type(LINE, { delay: 50 });
    await movie.pause(page, 800);
    await movie.card(page, 'document.typed');
  });
}

// Wouter sends the decision on the note along the approval route. Returns
// the decision's address.
async function wouterSendsDecision(page) {
  let url = '';
  await movie.step('decision', page, async () => {
    const nav = page.getByRole('link', { name: /^\s*Besluiten\s*$/ }).first();
    await movie.openApp(page, ['Decidiq', 'Besluitvorming'], `${base}/apps/decidiq/`);
    await movie.ready(page, { go: () => dismiss(page) });
    // The title cell is narrow and clips the title, so the row's link is clicked.
    const row = page.locator('tr, [role=row]').filter({ hasText: DECISION }).first();
    await movie.ready(page, {
      go: async () => {
        if (await movie.appears(nav, 20000)) await nav.click();
        else await page.goto(`${base}/apps/decidiq/decisions`);
      },
      until: row,
    });
    await row.waitFor({ timeout: 30000 });
    await movie.card(page, 'decision.list');
    const link = row.locator('a').first();
    const tab = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /Route en stemming/ }).first();
    await movie.ready(page, {
      go: async () => {
        if (await link.count()) await link.click({ force: true });
        else await row.click({ position: { x: 120, y: 15 } });
      },
      until: tab,
    });
    await tab.waitFor({ timeout: 30000 });
    url = page.url();
    await movie.card(page, 'decision.open');
    const send = page.locator('[data-testid=decision-send-for-approval]').or(page.getByRole('button', { name: 'Ter goedkeuring aanbieden' })).first();
    await movie.ready(page, { go: () => tab.click(), until: send });
    await send.waitFor({ timeout: 30000 });
    await movie.card(page, 'decision.route');
    await movie.uncard(page);
    await send.click();
    const confirm = page.locator('[data-testid=send-for-approval-send]');
    await confirm.waitFor({ timeout: 20000 });
    const route = page.getByText(ROUTE).last();
    await route.waitFor({ timeout: 20000 });
    await movie.pause(page, 1000);
    await route.click();
    await movie.card(page, 'decision.send');
    await movie.uncard(page);
    await confirm.click();
    await confirm.waitFor({ state: 'hidden', timeout: 30000 }).catch(() => log('the send dialog stayed open'));
    await movie.settle(page, 5000, 1500);
    await movie.card(page, 'decision.sent');
  });
  return url;
}

// Opens the decision on its Route en stemming tab.
async function openRoute(page, url) {
  await page.goto(url);
  const tab = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /Route en stemming/ }).first();
  if (await movie.appears(tab, 30000)) await tab.click();
  await movie.settle(page, 4000, 1000);
}

// An approver signs in and approves the step from the notification.
// Daan signs in before the nota reaches him, and waits on his Vandaag.
async function signsInFirst(page, who, scene) {
  await movie.step(`${scene}-login`, page, async () => {
    await signIn(page, who);
    await movie.introduce(page);
  });
}

// The route reaches who: the browser notification, the task on Vandaag, then
// the approval from the bell.
async function notified(page, who, scene, found) {
  await movie.step(`${scene}-notified`, page, async () => {
    await movie.notify(page, { title: found.subject, body: found.message || '' });
    await movie.card(page, `${scene}.notified`);
    await movie.uncard(page);
    // Vandaag loads its widgets off camera.
    const tasks = page.getByText('Mijn taken', { exact: true }).first();
    await movie.openApp(page, ['Vandaag', 'Intranet', 'Start'], `${base}/apps/launchpad/`, { until: tasks, timeout: 15000 });
    if (await tasks.isVisible().catch(() => false)) {
      await tasks.scrollIntoViewIfNeeded();
      await movie.card(page, `${scene}.task`);
      await movie.uncard(page);
    }
  });
}

async function approve(page, who, scene, text, signedIn = false) {
  if (!signedIn) await signsInFirst(page, who, scene);
  await movie.step(scene, page, async () => {
    const bell = page.getByRole('button', { name: /^\s*(Meldingen|Notifications)/ }).or(page.locator('.notifications-button')).first();
    await bell.waitFor({ timeout: 30000 });
    await movie.card(page, `${scene}.bell`);
    await movie.uncard(page);
    const item = page.locator('.notification').filter({ hasText: text }).first();
    await movie.ready(page, { go: () => bell.click(), until: item });
    await item.waitFor({ timeout: 30000 });
    await movie.card(page, `${scene}.open`);
    await movie.uncard(page);
    // A step with its own outcomes (an advice) opens the task to answer it.
    const finish = page.getByRole('button', { name: /^\s*(Advies geven|Give advice|Afronden|Complete)/ }).first();
    const goed = item.getByRole('button', { name: 'Goedkeuren' }).or(item.getByRole('link', { name: 'Goedkeuren' })).first();
    await movie.ready(page, { go: () => goed.click(), until: () => movie.appears(finish, 8000) });
    if (await finish.isVisible().catch(() => false)) {
      await movie.card(page, `${scene}.form`);
      await movie.uncard(page);
      await page.getByRole('textbox', { name: /Reactie|Response/ }).or(page.locator('textarea')).first()
        .pressSequentially(ADVICE, { delay: 25 });
      await finish.click();
    }
    await movie.settle(page, 5000, 1500);
    await movie.card(page, `${scene}.done`);
  });
}

(async () => {
  let failed = false;
  try {
    const wouter = await movie.actor('wouter');
    await movie.shot('wouter', () => wouterMail(wouter));
    await movie.shot('wouter', () => wouterWorksFromMail(wouter));
    await movie.shot('wouter', () => wouterDeck(wouter));
    await movie.shot('wouter', () => wouterOpensNota(wouter));
    // The editor's start stays out of the movie.
    const editor = await waitForEditor(wouter);
    await movie.shot('wouter', () => wouterWritesNota(wouter, editor));
    await movie.shot('wouter', () => movie.step('deck-decision', wouter, async () => {
      await openBoard(wouter);
      await movie.card(wouter, 'deck.decision', 2000);
      await movie.uncard(wouter);
      await dragCard(wouter, 'In behandeling', 'Ter besluitvorming');
    }));
    // Daan is signed in and at work before the nota reaches him.
    const daan = await movie.actor('daan');
    await movie.shot('daan', () => signsInFirst(daan, 'daan', 'advice'));
    const decisionUrl = await movie.shot('wouter', () => wouterSendsDecision(wouter));

    const forDaan = await waitForNotification('daan', 'Juridisch advies');
    await movie.shot('daan', () => notified(daan, 'daan', 'advice', forDaan));
    await movie.shot('daan', () => approve(daan, 'daan', 'advice', 'Juridisch advies', true));

    await waitForNotification('hans', 'Vaststelling');
    const hans = await movie.actor('hans');
    await movie.shot('hans', () => approve(hans, 'hans', 'decide', 'Vaststelling'));

    // Off camera: the route records Hans's decision, then Wouter's decision page shows it.
    advance();
    await until(wouter, () => openRoute(wouter, decisionUrl), wouter.getByText(/2 van 2 fasen besloten/));
    await movie.shot('wouter', async () => {
      await movie.step('decision-done', wouter, async () => {
        await movie.card(wouter, 'decision.done');
      });
      await movie.step('deck-done', wouter, async () => {
        await openBoard(wouter);
        await movie.card(wouter, 'deck.done', 2000);
        await movie.uncard(wouter);
        await dragCard(wouter, 'Ter besluitvorming', 'Afgerond');
      });
    });

    // Off camera: Vandaag, until the decision shows there as decided.
    await until(wouter, async () => { await wouter.goto(`${base}/apps/launchpad/`); await movie.settle(wouter, 6000, 500); },
      wouter.getByText('Vastgesteld'), 5);
    await movie.shot('wouter', () => movie.step('today', wouter, async () => {
      await movie.ready(wouter, { go: () => dismiss(wouter) });
      await movie.card(wouter, 'today.start');
      for (const [title, key] of [['Mijn taken', 'today.tasks'], ['Mijn notities', 'today.notes'], [BOARD, 'today.deck'], ['Mijn stukken in besluitvorming', 'today.decisions']]) {
        const widget = wouter.getByText(title, { exact: true }).first();
        if (await movie.appears(widget, 10000)) {
          await widget.scrollIntoViewIfNeeded().catch(() => {});
        } else {
          log('widget not seen:', title);
        }
        await movie.card(wouter, key);
      }
    }));

    await until(hans, async () => { await hans.goto(`${base}/apps/launchpad/`); await movie.settle(hans, 6000, 500); },
      hans.getByText('Besluiten van de afdeling'), 3);
    await movie.shot('hans', () => movie.step('team', hans, async () => {
      const widget = hans.getByText('Besluiten van de afdeling', { exact: true }).first();
      await movie.ready(hans, {
        go: async () => {
          await dismiss(hans);
          await widget.scrollIntoViewIfNeeded().catch(() => {});
        },
      });
      await movie.card(hans, 'team.decisions');
      movie.poster(hans);
      await movie.card(hans, 'team.end');
    }));
  } catch (e) {
    failed = true;
    log('stopped', e.message.split('\n')[0]);
    await movie.snapshot('stopped');
  }
  await movie.finish();
  process.exit(failed ? 1 : 0);
})();
