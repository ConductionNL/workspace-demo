// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The KVK movie: Sanne (KVK) registers Fenna's bakery from her mail, and
// Fenna (Mijn KVK) reports the bakery's move, which Sanne handles while Fenna
// watches. Two windows, one clip each; the captions are in captions.<lang>.json.
// Run it with ./demo movie kvk, which resets the demo and runs prep.sh first.
// The scenes click the demo's Dutch labels, so the demo runs in Dutch
// (movie.json's reset) whatever the caption language.
const path = require('path');
const { execSync } = require('child_process');
const { Movie } = require('../lib/record');

const movie = new Movie(__dirname);
const { base, log } = movie;
const caseId = process.env.CASE_ID;
const orgId = process.env.ORG_ID;
// The registration case and the company, as Dossiq lists them.
const CASE = 'Bakkerij De Gouden Korst';
const repo = path.join(__dirname, '..', '..');

// Finds the form field whose label starts with the given text (a pattern):
// the board look's label above the control, or the select's own label.
const field = (scope, label) => scope.locator('div.cn-form-dialog__field')
  .filter({ has: scope.page().locator('label', { hasText: new RegExp('^\\s*' + label) }) }).first();

// Opens the case's Zaak bewerken form: Meer > Bewerken, or a header Bewerken
// button where a case type keeps Edit out of the menu.
async function openEditForm(page) {
  const button = page.getByTestId('cn-detail-page-edit');
  if (await button.isVisible().catch(() => false)) {
    await button.click();
    return;
  }
  await page.locator('#app-content, #app-content-vue, main').getByRole('button', { name: /^\s*(Meer|More)\s*$/ }).first().click();
  await movie.pause(page, 1000);
  await page.getByRole('menuitem', { name: /^\s*(Bewerken|Edit)\s*$/ })
    .or(page.locator('[role=menu]').getByText(/^\s*(Bewerken|Edit)\s*$/))
    .first().click();
}

// Types each value into a multiselect field and takes it with Enter, at viewer
// speed; a value the field already holds is left alone (its chips sit on one
// line, the overflow behind an ellipsis, so the chip text is read from the DOM).
async function pick(page, box, values, delay, wait) {
  const search = box.locator('input[type=search]');
  for (const value of values) {
    const held = await box.locator('.vs__selected').allTextContents().catch(() => []);
    if (held.some((text) => text.trim().startsWith(value))) continue;
    await search.click();
    await search.pressSequentially(value, { delay });
    await movie.pause(page, wait);
    await search.press('Enter');
    await movie.pause(page, 600);
  }
}

async function sanneMailToCase(page) {
  const { user, password } = movie.config.actors.sanne;
  await movie.step('login', page, async () => {
    await movie.visit(page, base + '/login', { until: page.locator('#user') });
    await movie.card(page, 'login.start');
    await movie.login(page, user, password);
    await movie.ready(page);
    await movie.card(page, 'login.home');
  });
  await movie.step('mail', page, async () => {
    await movie.ready(page, { go: () => page.click('a.thematiq-app-pins__pin:has-text("Mail")'), until: page.getByText('Inschrijving eenmanszaak') });
    await movie.card(page, 'mail.new', 2000);
    await movie.ready(page, { go: () => page.getByText('Inschrijving eenmanszaak').first().click() });
    await movie.card(page, 'mail.read');
  });
  await movie.step('link', page, async () => {
    await movie.card(page, 'link.search', 2000);
    // One 'Koppelen aan' field searches every kind at once (OpenRegister >= 7ee61dce).
    const panel = page.locator('.or-mail-sidebar');
    const input = panel.locator('input[data-testid="or-connect-field"]')
      .or(panel.locator('[data-testid="or-connect-field"] input'))
      .first();
    // The panel opens off camera.
    await movie.ready(page, {
      go: async () => {
        if (!(await panel.isVisible().catch(() => false))) await page.locator('.or-mail-connections-button').first().click();
      },
      until: input,
    });
    await input.waitFor({ timeout: 30000 });
    await input.scrollIntoViewIfNeeded();
    await input.click();
    await input.pressSequentially('HR-2026-0412', { delay: 90 });
    // The matches are grouped per kind; the case group is labelled in the reader's language.
    const hit = panel.getByRole('group', { name: /^\s*(Zaak|Zaken|Case|Cases)\s*$/ })
      .getByRole('option').filter({ hasText: '#HR-2026-0412' })
      .or(panel.getByRole('option').filter({ hasText: '#HR-2026-0412' }))
      .first();
    await hit.waitFor({ timeout: 15000 });
    await movie.pause(page, 1000);
    await movie.ready(page, { go: () => hit.click() });
    await movie.card(page, 'link.done');
  });
}

async function sanneHandlesRegistration(page) {
  await movie.step('case', page, async () => {
    await movie.openCase(page, CASE, `${base}/apps/dossiq/cases/${caseId}`, { until: page.getByText('Adres in de BAG') });
    await movie.card(page, 'case.open');
    await page.getByText('Adres in de BAG').first().scrollIntoViewIfNeeded();
    await movie.card(page, 'case.bag');
    await page.getByText('Andere inschrijvingen op dit adres').first().scrollIntoViewIfNeeded();
    await movie.card(page, 'case.address');
    await page.getByText('Aanvrager').first().scrollIntoViewIfNeeded().catch(() => {});
    await movie.card(page, 'case.owner');
  });
  await movie.step('edit', page, async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    // On a KVK case Bewerken sits in the Meer menu (dossiq kvk set: CaseDetail
    // editInMenu); the case fields themselves edit inline, one at a time, so
    // the trade names and SBI codes are reached through the Zaak bewerken form.
    const dialog = page.locator('[role=dialog]').filter({ has: page.locator('.cn-form-dialog__field') }).last();
    const names = field(dialog, 'Handelsnamen').locator('input[type=search]');
    await openEditForm(page);
    await movie.ready(page, { until: names });
    await movie.pause(page, 1000);
    await names.scrollIntoViewIfNeeded();
    await movie.card(page, 'edit.names', 1500);
    await pick(page, field(dialog, 'Handelsnamen'), ['Bakkerij De Gouden Korst', 'De Gouden Korst Banket'], 45, 500);
    await movie.card(page, 'edit.sbi', 1500);
    const sbi = field(dialog, '(Sbi activiteiten|Activiteiten \\(SBI\\))');
    await sbi.scrollIntoViewIfNeeded();
    await pick(page, sbi, ['10711', '47241', '47819'], 70, 700);
    await movie.pause(page, 1500);
    await dialog.getByRole('button', { name: 'Opslaan' }).last().click();
    await dialog.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => log('the edit form stayed open after Opslaan'));
    await movie.settle(page, 4000, 1000);
  });
  await movie.step('document', page, async () => {
    const row = page.locator('tr', { hasText: 'Bevestiging inschrijving' }).first();
    const files = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /^\s*(Documenten|Bestanden|Files|Documents)\b/ }).first();
    if (await files.isVisible().catch(() => false)) await movie.ready(page, { go: () => files.click(), until: row });
    else await movie.visit(page, `${base}/apps/dossiq/cases/${caseId}?_tab=case-files`, { until: row });
    if (!(await row.isVisible().catch(() => false))) {
      log('no confirmation letter in the case; document step skipped');
      return;
    }
    await movie.card(page, 'document.open');
    await row.locator('button').last().click();
    await movie.pause(page, 1200);
    // Wait for the editor's toolbar off camera, not a fixed time: a cold Euro-Office takes longer.
    let editor = null;
    await movie.ready(page, {
      go: () => page.getByRole('menuitem', { name: 'Openen in editor' }).first().click(),
      until: async () => {
        for (let i = 0; i < 60; i++) {
          await movie.pause(page, 1000);
          editor = page.frames().find((f) => f.name() === 'frameEditor');
          const ready = editor && await editor.evaluate(() => !!document.querySelector('#toolbar .tabs, .toolbar .ribtab, #id-toolbar-full') && ![...document.querySelectorAll('.asc-loadmask, .asc-loadmask-body, #loadmask, .loadmask')].some((el) => el.offsetParent !== null) && ![...document.querySelectorAll('div, span')].some((el) => el.offsetParent !== null && el.children.length === 0 && /(wordt geladen|Loading document|Document laden)/i.test(el.textContent || ''))).catch(() => false);
          if (ready) break;
        }
        // The first-visit tips go while the wait is still cut.
        await movie.pause(page, 800);
        await movie.hideEditorTips(editor);
      },
    });
    await page.mouse.click(800, 400);
    // The viewer first sees the letter as KVK sends it: the letterhead on top.
    await page.keyboard.press('Control+Home');
    await movie.look(page, 2500);
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Extra handelsnaam: De Gouden Korst Banket', { delay: 55 });
    await movie.card(page, 'document.typed');
    await movie.openCase(page, CASE, `${base}/apps/dossiq/cases/${caseId}`, { until: page.getByRole('button', { name: 'Inschrijving bevestigen' }) });
  });
  await movie.step('register', page, async () => {
    await movie.card(page, 'register.start', 2000);
    await page.evaluate(() => window.scrollTo(0, 0));
    // The edit leaves the case locked to Sanne, which blocks the next action.
    const dialog = page.locator('[role=dialog]').last();
    for (let attempt = 0; attempt < 2; attempt++) {
      const unlock = page.getByRole('button', { name: 'Unlock' });
      if (await unlock.count()) {
        await unlock.first().click();
        await movie.pause(page, 2000);
      }
      await page.getByRole('button', { name: 'Inschrijving bevestigen' }).first().click();
      if (await movie.appears(dialog, 15000)) break;
      log('no registration dialog, reloading the case');
      await movie.ready(page, { go: () => page.reload() });
    }
    const result = dialog.locator('input[type=search]').first();
    await result.click();
    await movie.pause(page, 800);
    const options = page.locator('.vs__dropdown-menu li');
    log('registration result options:', (await options.allInnerTexts()).join(' | '));
    const fitting = options.filter({ hasText: /Ingeschreven|Inschrijving|Toegekend|Verleend/ });
    await ((await fitting.count()) ? fitting : options).first().click();
    await movie.pause(page, 800);
    await movie.uncard(page);
    await dialog.getByRole('button', { name: 'Inschrijving bevestigen' }).last().click();
    await movie.settle(page, 5000, 1500);
    await movie.card(page, 'register.done');
  });
}

// Returns the temporary password of Fenna's new account.
async function sanneCreatesAccount(page) {
  let secret = '';
  await movie.step('account', page, async () => {
    const more = page.getByRole('button', { name: 'Meer' }).first();
    // From the case to the company: Ondernemingen in Dossiq's navigation, then its row.
    const companies = page.getByRole('link', { name: /^\s*(Ondernemingen|Organisaties)\s*$/ }).first();
    if (await companies.isVisible().catch(() => false)) await movie.ready(page, { go: () => companies.click() });
    if (!(await movie.openItem(page, CASE, { until: more, wait: 8000 }))) {
      log('company not listed; opened by url');
      await movie.visit(page, `${base}/apps/dossiq/organisations/${orgId}`, { until: more });
    }
    await more.waitFor({ timeout: 30000 });
    await movie.card(page, 'account.open');
    await more.click();
    await movie.pause(page, 1200);
    await page.getByText('Account aanmaken').first().click();
    const dlg = page.locator('[role=dialog]').last();
    await dlg.locator('input').first().waitFor({ timeout: 15000 });
    await movie.pause(page, 1000);
    await dlg.locator('input').nth(0).pressSequentially(movie.config.actors.fenna.name, { delay: 45 });
    await dlg.locator('input').nth(1).pressSequentially(movie.config.actors.fenna.user, { delay: 35 });
    await movie.pause(page, 800);
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/apps/portaliq/api/accounts/for-object') && r.request().method() === 'POST', { timeout: 30000 }),
      dlg.getByRole('button', { name: 'Account aanmaken' }).click(),
    ]);
    const answer = await response.json().catch(() => ({}));
    secret = answer.initialPassword || '';
    await movie.pause(page, 1000);
    if (!secret) {
      const text = await page.locator('[role=dialog]').last().innerText();
      const match = text.match(/Tijdelijk wachtwoord:\s*([A-Za-z0-9]+)/);
      secret = match ? match[1] : '';
    }
    await movie.card(page, 'account.done');
    // Sanne closes the dialog, so her next screen is not behind it.
    const close = page.locator('[role=dialog]').last().getByRole('button', { name: /^\s*(Sluiten|Close)\s*$/ }).first();
    if (await close.isVisible().catch(() => false)) await close.click();
  });
  return secret;
}

async function fennaRequestsMove(page, secret) {
  await movie.step('portal', page, async () => {
    const login = page.getByRole('button', { name: 'Inloggen' }).or(page.getByRole('link', { name: 'Inloggen' })).first();
    await movie.visit(page, `${base}/index.php/apps/portaliq/site?portal=mijn-kvk`, { until: login });
    await login.waitFor({ timeout: 30000 });
    await movie.card(page, 'portal.login');
    // Mijn KVK's own sign-in page, inside the portal: 'Met je KVK-account'.
    const email = page.getByLabel('E-mailadres');
    await movie.ready(page, { go: () => login.click(), until: email });
    await email.pressSequentially(movie.config.actors.fenna.email || movie.config.actors.fenna.user, { delay: 40 });
    await page.getByLabel('Wachtwoord').pressSequentially(secret, { delay: 30 });
    const submit = page.locator('form').filter({ has: page.getByLabel('Wachtwoord') }).getByRole('button', { name: 'Inloggen' }).first();
    await movie.ready(page, { go: () => submit.click() });
    // Her new Mijn KVK overview gets its full reading time and a look.
    await movie.card(page, 'portal.home');
    await movie.look(page, 1500);
    movie.poster(page);
  });
  await movie.step('move', page, async () => {
    // From her Mijn KVK overview, where 'Wijziging doorgeven' is a button of its own.
    const change = page.getByRole('link', { name: /^\s*Wijziging doorgeven\s*$/ })
      .or(page.getByRole('button', { name: /^\s*Wijziging doorgeven\s*$/ }))
      .filter({ visible: true }).first();
    if (!(await movie.appears(change, 8000))) {
      const overview = page.getByRole('link', { name: /^\s*(Overzicht|Mijn KVK)\s*$/ }).filter({ visible: true }).first();
      await movie.ready(page, { go: () => overview.click(), until: change });
    }
    await change.waitFor({ timeout: 30000 });
    await movie.ready(page, { go: () => change.click(), until: page.getByLabel('Postcode') });
    await page.getByLabel('Postcode').waitFor({ timeout: 30000 });
    await movie.card(page, 'move.start', 2000);
    const date = new Date(Date.now() + 14 * 864e5);
    const type = async (label, value) => { await page.getByLabel(label).pressSequentially(value, { delay: 60 }); };
    await type('Postcode', '3812 PL');
    await type('Huisnummer', '8');
    await type('Straat', 'Korenmolenstraat');
    await type('Plaats', 'Amersfoort');
    await type('Dag', String(date.getDate()));
    await type('Maand', String(date.getMonth() + 1));
    await type('Jaar', String(date.getFullYear()));
    const send = page.getByRole('button', { name: 'Versturen' }).first();
    await movie.ready(page, { go: () => page.getByRole('button', { name: 'Volgende stap' }).first().click(), until: send });
    await send.waitFor({ timeout: 30000 });
    await movie.card(page, 'move.check');
    await send.click();
    await movie.settle(page, 4000, 1500);
  });
}

// The move case Fenna's form made, read over the API.
async function moveCaseId() {
  const auth = 'Basic ' + Buffer.from('admin:admin').toString('base64');
  const user = encodeURIComponent(movie.config.actors.fenna.user);
  const res = await fetch(`${base}/index.php/apps/openregister/api/objects/dossiq/case?portalSubject=${user}&_limit=5`, { headers: { Authorization: auth } });
  const data = await res.json();
  const row = (data.results || []).find((r) => /Verhuizing/.test(r.title || ''));
  return row ? (row.id || row['@self'].id) : '';
}

// The intake becomes a case in a background job. Off camera: one cron run
// (it may collide with the demo's own cron, a harmless race in Nextcloud 34),
// then wait until the case exists.
async function waitForMoveCase() {
  try {
    execSync(`DEMO=${movie.config.demo} docker compose exec -T -u www-data nextcloud php cron.php`, { cwd: repo, stdio: 'ignore' });
  } catch (e) {
    log('cron run failed, waiting for the demo cron');
  }
  for (let i = 0; i < 40; i++) {
    const id = await moveCaseId();
    if (id) return id;
    await new Promise((r) => setTimeout(r, 15000));
  }
  throw new Error('the move case did not appear within ten minutes');
}

async function fennaSeesMoveCase(page) {
  await movie.step('move-case', page, async () => {
    const mine = page.getByRole('link', { name: /^\s*Mijn zaken\s*$/ }).first();
    if (await movie.appears(mine, 8000)) await movie.ready(page, { go: () => mine.click(), until: page.getByText('Verhuizing doorgeven') });
    else await movie.visit(page, `${base}/index.php/apps/portaliq/site?portal=mijn-kvk&route=%2Fmijn%2Fdossiq%2FmijnZaken`, { until: page.getByText('Verhuizing doorgeven') });
    await movie.card(page, 'moveCase.list');
    // With one case, Mijn zaken may open it straight away.
    const link = page.getByRole('link', { name: 'Verhuizing doorgeven' }).filter({ visible: true }).first();
    if (await link.isVisible().catch(() => false)) {
      await movie.ready(page, { go: () => link.click() });
    }
    // The case status page holds: its caption in full, then a long look at the steps.
    await movie.card(page, 'moveCase.follow');
    await movie.look(page, 3000);
  });
}

// Sanne moves the case one status on, with a reason for its history.
async function act(page, choice, reason, card, outcome = '') {
  await page.getByRole('button', { name: 'Volgende stap' }).last().click();
  const dialog = page.locator('[data-testid=case-acts-dialog]');
  await dialog.getByText(choice, { exact: true }).first().waitFor({ timeout: 15000 });
  const refusal = await dialog.getByText(/Claim this case first|Pak deze zaak eerst op|eerst op/i).count().catch(() => 0);
  if (refusal) log(`act ${choice}: the dialog says to claim the case first`);
  await movie.pause(page, 800);
  await dialog.getByText(choice, { exact: true }).first().click();
  await movie.pause(page, 1000);
  await dialog.locator('textarea').first().pressSequentially(reason, { delay: 35 });
  // Some steps also ask for a result.
  const result = dialog.locator('input[type=search]').first();
  if (await result.count()) {
    await result.click();
    await movie.pause(page, 800);
    const options = page.locator('.vs__dropdown-menu li');
    await (outcome ? options.filter({ hasText: outcome }) : options).first().click();
    await movie.pause(page, 600);
  }
  await movie.card(page, card, 2000);
  await movie.uncard(page);
  const moved = page.waitForResponse((r) => r.request().method() === 'POST' && /\/apps\/(dossiq|openregister)\//.test(r.url()), { timeout: 20000 })
    .then((r) => log(`act ${choice}: POST`, r.status(), new URL(r.url()).pathname), () => log(`act ${choice}: no POST within 20 s`));
  await dialog.getByRole('button', { name: choice }).last().click();
  await moved;
  await movie.settle(page, 5000, 1500);
}

// Sanne picks the unclaimed case up with the case header's own Oppakken, so
// she becomes its handler before she moves it (claim before acting). The
// header shows it as a button, or under Meer when the header is full.
async function claim(page) {
  await headerReport(page, 'before claim');
  const claimed = page.waitForResponse((r) => r.request().method() === 'POST' && /\/claim(\?|$)|\/actions\/claim(\?|$)/.test(new URL(r.url()).pathname), { timeout: 60000 })
    .then((r) => log('claim: POST', r.status(), new URL(r.url()).pathname), () => log('claim: no claim request within 60 s'));
  const button = page.getByRole('button', { name: 'Oppakken', exact: true }).filter({ visible: true }).first();
  if (await movie.appears(button, 8000)) {
    log('claim: Oppakken on the header');
    await movie.pause(page, 600);
    await button.click();
  } else {
    const more = page.getByRole('button', { name: 'Meer', exact: true }).filter({ visible: true }).first();
    if (await movie.appears(more, 5000)) {
      await more.click();
      await movie.pause(page, 600);
      const items = await page.getByRole('menuitem').filter({ visible: true }).allInnerTexts().catch(() => []);
      log('claim: Meer holds', JSON.stringify(items.map((t) => t.replace(/\s+/g, ' ').trim())));
      const item = page.getByRole('menuitem', { name: 'Oppakken' }).first();
      if (await movie.appears(item, 5000)) await item.click();
      else log('claim: no Oppakken under Meer either');
    } else {
      log('claim: neither Oppakken nor Meer on the case header');
    }
  }
  await movie.card(page, 'handle.claim', 1500);
  await claimed;
  await button.waitFor({ state: 'hidden', timeout: 20000 }).catch(() => log('claim: Oppakken still shown'));
  await movie.uncard(page);
  await movie.settle(page, 4000, 1000);
  await headerReport(page, 'after claim');
}

// Off camera, into the log: the case header's buttons and what is still loading.
async function headerReport(page, when) {
  const buttons = await page.locator('main, #app-content, #app-content-vue').first().getByRole('button').filter({ visible: true }).allInnerTexts().catch(() => []);
  const loading = await page.locator('span.material-design-icon.loading-icon').filter({ visible: true }).count().catch(() => -1);
  const parents = await page.locator('span.material-design-icon.loading-icon').filter({ visible: true }).evaluateAll((els) => els.slice(0, 4).map((e) => {
    const p = e.closest('[class]:not(.loading-icon):not(.material-design-icon)');
    return p ? `${p.tagName.toLowerCase()}.${String(p.className).split(/\s+/).slice(0, 3).join('.')}` : '?';
  })).catch(() => []);
  log(`header ${when}:`, JSON.stringify(buttons.map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 25)), 'loading icons', loading, JSON.stringify(parents));
}

// Fenna's case page picks up the new status by itself; waits until it shows
// (the still wait is cut short) and keeps the new status in view.
async function watchStatus(page, card, expect) {
  await movie.card(page, card, 500);
  // The record head's badge carries the status as the portal shows it (its
  // public label); the page reads the case again every caseRefreshSeconds.
  const badge = page.locator('[data-testid=record-head-badge]').filter({ hasText: expect }).first();
  await badge.or(page.getByText(expect, { exact: true }).first()).first().waitFor({ timeout: 45000 })
    .then(() => log('status seen:', expect), () => log('status not seen:', expect));
  await movie.look(page, 2000);
}

(async () => {
  let failed = false;
  try {
    const sanne = await movie.actor('sanne');
    await movie.shot('sanne', () => sanneMailToCase(sanne));
    await movie.shot('sanne', () => sanneHandlesRegistration(sanne));
    const secret = await movie.shot('sanne', () => sanneCreatesAccount(sanne));
    log('temporary password found:', secret ? 'yes' : 'no');
    const fenna = await movie.actor('fenna');
    await movie.shot('fenna', () => fennaRequestsMove(fenna, secret));
    const id = await waitForMoveCase();
    log('move case', id);
    await movie.shot('fenna', () => fennaSeesMoveCase(fenna));
    await movie.shot('sanne', async () => {
      // Sanne finds the move in her team's work queue in Dossiq, as the caption says.
      await movie.openApp(sanne, ['Dossiq', 'Zaken'], `${base}/apps/dossiq/`);
      const queue = sanne.getByRole('link', { name: /^\s*Werkvoorraad\b/ }).filter({ visible: true }).first();
      if (await movie.appears(queue, 8000)) await movie.ready(sanne, { go: () => queue.click() });
      await movie.openCase(sanne, 'Verhuizing doorgeven', `${base}/apps/dossiq/cases/${id}`, { until: sanne.getByRole('button', { name: 'Volgende stap' }) });
      await movie.card(sanne, 'handle.queue');
      await claim(sanne);
      await act(sanne, 'In behandeling nemen', 'Ik pak de verhuizing van Bakkerij De Gouden Korst op.', 'handle.take');
    });
    await movie.shot('fenna', () => watchStatus(fenna, 'follow.taken', 'In behandeling'));
    await movie.shot('sanne', async () => {
      await act(sanne, 'Controle afronden', 'Nieuw adres bestaat in de BAG: Korenmolenstraat 8, Amersfoort.', 'handle.check');
      await act(sanne, 'Verhuizing inschrijven', 'Verhuizing ingeschreven per de opgegeven datum.', 'handle.register', 'Verhuisd');
    });
    await movie.shot('fenna', () => watchStatus(fenna, 'follow.done', 'Afgerond'));
  } catch (e) {
    failed = true;
    log('stopped', e.message.split('\n')[0]);
    await movie.snapshot('stopped');
  }
  await movie.finish();
  process.exit(failed ? 1 : 0);
})();
