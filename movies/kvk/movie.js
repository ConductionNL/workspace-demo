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
const repo = path.join(__dirname, '..', '..');

// Finds the form field whose label starts with the given text.
const field = (page, label) => page.locator('label.cn-form-field__label', { hasText: new RegExp('^' + label) }).first()
  .locator('xpath=ancestor::div[contains(@class,"cn-form-dialog__field")][1]');

async function sanneMailToCase(page) {
  const { user, password } = movie.config.actors.sanne;
  await movie.step('login', page, async () => {
    await page.goto(base + '/login');
    await movie.card(page, 'login.start', 3000);
    await movie.login(page, user, password);
    await movie.settle(page, 6000, 1500);
    await movie.card(page, 'login.home', 4000);
  });
  await movie.step('mail', page, async () => {
    await page.click('a.thematiq-app-pins__pin:has-text("Mail")');
    await movie.appears(page.getByText('Inschrijving eenmanszaak'));
    await movie.settle(page, 4000, 1500);
    await movie.card(page, 'mail.new', 2000);
    await page.getByText('Inschrijving eenmanszaak').first().click();
    await movie.settle(page, 5000, 1500);
    await movie.card(page, 'mail.read', 3500);
  });
  await movie.step('link', page, async () => {
    await movie.card(page, 'link.search', 2000);
    // One 'Koppelen aan' field searches every kind at once (OpenRegister >= 7ee61dce).
    const panel = page.locator('.or-mail-sidebar');
    if (!(await panel.isVisible().catch(() => false))) {
      await page.locator('.or-mail-connections-button').first().click();
    }
    const input = panel.locator('input[data-testid="or-connect-field"]')
      .or(panel.locator('[data-testid="or-connect-field"] input'))
      .first();
    await input.waitFor({ timeout: 30000 });
    await movie.settle(page, 3000, 800);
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
    await hit.click();
    await movie.settle(page, 6000, 1500);
    await movie.card(page, 'link.done', 2500);
  });
}

async function sanneHandlesRegistration(page) {
  await movie.step('case', page, async () => {
    await page.goto(`${base}/apps/dossiq/cases/${caseId}`);
    await movie.appears(page.getByText('Adres in de BAG'));
    await movie.settle(page, 4000, 1500);
    await movie.card(page, 'case.open', 3000);
    await page.getByText('Adres in de BAG').first().scrollIntoViewIfNeeded();
    await movie.card(page, 'case.bag', 3000);
    await page.getByText('Andere inschrijvingen op dit adres').first().scrollIntoViewIfNeeded();
    await movie.card(page, 'case.address', 3500);
    await page.getByText('Aanvrager').first().scrollIntoViewIfNeeded().catch(() => {});
    await movie.card(page, 'case.owner', 3000);
  });
  await movie.step('edit', page, async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Bewerken' }).first().click();
    const names = field(page, 'Handelsnamen').locator('input[type=search]');
    await names.waitFor({ timeout: 15000 });
    await movie.pause(page, 1000);
    await names.scrollIntoViewIfNeeded();
    await movie.card(page, 'edit.names', 1500);
    for (const n of ['Bakkerij De Gouden Korst', 'De Gouden Korst Banket']) {
      await names.click();
      await names.pressSequentially(n, { delay: 45 });
      await movie.pause(page, 500);
      await names.press('Enter');
      await movie.pause(page, 600);
    }
    await movie.card(page, 'edit.sbi', 1500);
    const sbi = field(page, 'Sbi activiteiten').locator('input[type=search]');
    for (const code of ['10711', '47241', '47819']) {
      await sbi.click();
      await sbi.pressSequentially(code, { delay: 70 });
      await movie.pause(page, 700);
      await sbi.press('Enter');
      await movie.pause(page, 600);
    }
    await movie.pause(page, 1500);
    await page.getByRole('button', { name: 'Opslaan' }).last().click();
    await movie.settle(page, 4000, 1000);
  });
  await movie.step('document', page, async () => {
    await page.goto(`${base}/apps/dossiq/cases/${caseId}?_tab=case-files`);
    const row = page.locator('tr', { hasText: 'Bevestiging inschrijving' }).first();
    if (!(await movie.appears(row, 30000))) {
      log('no confirmation letter in the case; document step skipped');
      return;
    }
    await movie.pause(page, 1500);
    await movie.card(page, 'document.open', 2500);
    await row.locator('button').last().click();
    await movie.pause(page, 1200);
    await page.getByRole('menuitem', { name: 'Openen in editor' }).first().click();
    // Wait for the editor's toolbar, not a fixed time: a cold Euro-Office takes longer.
    let editor = null;
    for (let i = 0; i < 60; i++) {
      await movie.pause(page, 1000);
      editor = page.frames().find((f) => f.name() === 'frameEditor');
      const ready = editor && await editor.evaluate(() => !!document.querySelector('#toolbar .tabs, .toolbar .ribtab, #id-toolbar-full')).catch(() => false);
      if (ready) break;
    }
    await movie.pause(page, 1500);
    if (editor) await editor.getByRole('button', { name: 'OK' }).click({ timeout: 2000 }).catch(() => {});
    await page.mouse.click(800, 400);
    await movie.pause(page, 600);
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Extra handelsnaam: De Gouden Korst Banket', { delay: 55 });
    await movie.card(page, 'document.typed', 3500);
    await page.goto(`${base}/apps/dossiq/cases/${caseId}`);
    await movie.appears(page.getByRole('button', { name: 'Inschrijving bevestigen' }));
    await movie.settle(page, 4000, 1500);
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
      await page.reload();
      await movie.settle(page, 8000, 1500);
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
    await movie.card(page, 'register.done', 3500);
  });
}

// Returns the temporary password of Fenna's new account.
async function sanneCreatesAccount(page) {
  let secret = '';
  await movie.step('account', page, async () => {
    await page.goto(`${base}/apps/dossiq/organisations/${orgId}`);
    const more = page.getByRole('button', { name: 'Meer' }).first();
    await more.waitFor({ timeout: 30000 });
    await movie.settle(page, 4000, 1500);
    await movie.card(page, 'account.open', 3000);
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
    await movie.pause(page, 3000);
    if (!secret) {
      const text = await page.locator('[role=dialog]').last().innerText();
      const match = text.match(/Tijdelijk wachtwoord:\s*([A-Za-z0-9]+)/);
      secret = match ? match[1] : '';
    }
    await movie.card(page, 'account.done', 3500);
  });
  return secret;
}

async function fennaRequestsMove(page, secret) {
  await movie.step('portal', page, async () => {
    await page.goto(`${base}/index.php/apps/portaliq/site?portal=mijn-kvk`);
    const login = page.getByRole('button', { name: 'Inloggen' }).or(page.getByRole('link', { name: 'Inloggen' })).first();
    await login.waitFor({ timeout: 30000 });
    await movie.pause(page, 2000);
    await movie.card(page, 'portal.login', 3000);
    await login.click();
    await movie.settle(page, 3000, 1000);
    const way = page.getByText(/KVK-account|met je account/i).first();
    if (await way.count()) {
      await way.click();
      await movie.settle(page, 3000, 1000);
    }
    await movie.login(page, movie.config.actors.fenna.user, secret);
    await movie.settle(page, 6000, 1500);
    await movie.card(page, 'portal.home', 1500);
    movie.poster(page);
    await movie.pause(page, 2000);
  });
  await movie.step('move', page, async () => {
    await page.getByRole('link', { name: 'Home' }).first().click();
    const change = page.getByRole('link', { name: 'Wijziging doorgeven' }).first();
    await change.waitFor({ timeout: 30000 });
    await movie.pause(page, 1500);
    await change.click();
    await page.getByLabel('Postcode').waitFor({ timeout: 30000 });
    await movie.pause(page, 1500);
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
    await page.getByRole('button', { name: 'Volgende stap' }).first().click();
    const send = page.getByRole('button', { name: 'Versturen' }).first();
    await send.waitFor({ timeout: 30000 });
    await movie.pause(page, 1500);
    await movie.card(page, 'move.check', 2500);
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
    await page.goto(`${base}/index.php/apps/portaliq/site?portal=mijn-kvk&route=%2Fmijn%2Fdossiq%2FmijnZaken`);
    await movie.appears(page.getByText('Verhuizing doorgeven'));
    await movie.settle(page, 4000, 1500);
    await movie.card(page, 'moveCase.list', 3000);
    // With one case, Mijn zaken may open it straight away.
    const link = page.getByRole('link', { name: 'Verhuizing doorgeven' });
    if (await link.count()) {
      await link.first().click();
      await movie.settle(page, 6000, 1500);
    }
    await movie.card(page, 'moveCase.follow', 2500);
  });
}

// Sanne moves the case one status on, with a reason for its history.
async function act(page, choice, reason, card, outcome = '') {
  await page.getByRole('button', { name: 'Volgende stap' }).last().click();
  const dialog = page.locator('[data-testid=case-acts-dialog]');
  await dialog.getByText(choice, { exact: true }).first().waitFor({ timeout: 15000 });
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
  await dialog.getByRole('button', { name: choice }).last().click();
  await movie.settle(page, 5000, 1500);
}

// Fenna's case page picks up the new status by itself; waits until it shows.
async function watchStatus(page, card, expect) {
  await movie.card(page, card, 500);
  await page.getByText(expect).first().waitFor({ timeout: 40000 }).catch(() => log('status not seen:', expect));
  await movie.pause(page, 2500);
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
      await sanne.goto(`${base}/apps/dossiq/cases/${id}`);
      await movie.appears(sanne.getByRole('button', { name: 'Volgende stap' }));
      await movie.settle(sanne, 4000, 1500);
      await movie.card(sanne, 'handle.queue', 3000);
      await act(sanne, 'In behandeling nemen', 'Ik pak de verhuizing van Bakkerij De Gouden Korst op.', 'handle.take');
    });
    await movie.shot('fenna', () => watchStatus(fenna, 'follow.taken', 'In behandeling'));
    await movie.shot('sanne', async () => {
      await act(sanne, 'Controle afronden', 'Nieuw adres bestaat in de BAG: Korenmolenstraat 8, Amersfoort.', 'handle.check');
      await act(sanne, 'Verhuizing inschrijven', 'Verhuizing ingeschreven per de opgegeven datum.', 'handle.register', 'Verhuisd');
    });
    await movie.shot('fenna', () => watchStatus(fenna, 'follow.done', 'Afgehandeld'));
  } catch (e) {
    failed = true;
    log('stopped', e.message.split('\n')[0]);
    await movie.snapshot('stopped');
  }
  await movie.finish();
  process.exit(failed ? 1 : 0);
})();
