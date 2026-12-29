// SPDX-FileCopyrightText: 2026 Conduction B.V.
// SPDX-License-Identifier: EUPL-1.2
//
// The Zuiddrecht movie: administrative decision-making, from the alderman's
// mail to a decision of the college. Lars de Koning (policy adviser, traffic)
// makes a College-besluit case from Karin Verbeek's mail, writes the
// collegeadvies in Collabora and offers it for initialling; Marleen Postma
// (team lead) initials it and puts it on the college agenda; Karin Verbeek
// (alderman) records the college's decision, which closes the case. Three
// windows, one clip each; the captions are in captions.<lang>.json. Run it
// with ./demo movie zuiddrecht, which resets the demo and runs prep.sh first.
// The scenes click the demo's Dutch labels, so the demo runs in Dutch
// (movie.json's reset) whatever the caption language.
//
// The scenes take the Movie as an argument, so another movie (baarn: the same
// flow in another house style) records them with its own movie.json and
// captions: require('../zuiddrecht/movie').record(new Movie(__dirname)).
const { Movie } = require('../lib/record');

// The case's title; the decision is called 'Collegebesluit: <title>'.
const TITLE = 'Verlichting fietspad Lindelaan';
// The alderman's mail in Lars's inbox (demos/zuiddrecht/mail).
const SUBJECT = 'Collegebesluit verlichting fietspad Lindelaan voorbereiden';
const ADVICE = 'Advies: ledverlichting met bewegingssensor langs het hele fietspad, aanleg in het voorjaar.';

// The demo password of an actor: DEMO_PASSWORD (prep.sh passes the demo's
// own when its .env sets one), else movie.json's.
const password = (movie, who) => process.env.DEMO_PASSWORD || movie.config.actors[who].password;

// Finds the form field whose label starts with one of the given texts.
const field = (page, labels) => page.locator('label.cn-form-field__label', { hasText: new RegExp('^\\s*(' + labels + ')') }).first()
  .locator('xpath=ancestor::div[contains(@class,"cn-form-dialog__field")][1]');

// Closes a first-visit dialog or tour that may cover the page after a login.
async function dismiss(movie, page) {
  const dialog = page.locator('[role=dialog]:visible');
  if (await movie.appears(dialog, 3000)) {
    await page.keyboard.press('Escape');
    await movie.pause(page, 800);
  }
}

// Signs in: the typing on camera, the load and a first-visit dialog off camera.
async function signIn(movie, page, who) {
  await movie.visit(page, movie.base + '/login', { until: page.locator('#user'), timeout: 60000 });
  await page.locator('#user').waitFor({ timeout: 60000 });
  await movie.login(page, movie.config.actors[who].user, password(movie, who));
  await movie.ready(page, { go: () => dismiss(movie, page) });
}

// The case Lars just made, over the API: the newest case with the movie's title.
async function caseByTitle(movie) {
  const { user } = movie.config.actors.lars;
  const auth = 'Basic ' + Buffer.from(`${user}:${password(movie, 'lars')}`).toString('base64');
  const url = `${movie.base}/index.php/apps/openregister/api/objects/dossiq/case?title=${encodeURIComponent(TITLE)}&_limit=5`;
  const res = await fetch(url, { headers: { Authorization: auth, 'OCS-APIRequest': 'true' } });
  const data = await res.json().catch(() => ({}));
  const rows = (data.results || []).sort((a, b) => String((b['@self'] || {}).created || '').localeCompare(String((a['@self'] || {}).created || '')));
  return rows.length ? (rows[0].id || rows[0]['@self'].id) : '';
}

// Lars reads the alderman's mail and makes a College-besluit case from it.
// Returns the case id.
async function larsMailToCase(movie, page) {
  let caseId = '';
  await movie.step('login', page, async () => {
    await movie.visit(page, movie.base + '/login', { until: page.locator('#user'), timeout: 60000 });
    await page.locator('#user').waitFor({ timeout: 60000 });
    await movie.card(page, 'login.start');
    await movie.uncard(page);
    await movie.login(page, movie.config.actors.lars.user, password(movie, 'lars'));
    await movie.ready(page, { go: () => dismiss(movie, page) });
    await movie.introduce(page);
  });
  await movie.step('mail', page, async () => {
    // /apps/mail/, not /index.php/apps/mail/: the latter shows an empty Mail.
    const mail = page.getByText(SUBJECT).first();
    await movie.openApp(page, ['E-mail', 'Mail'], movie.base + '/apps/mail/', { until: mail, timeout: 60000 });
    await mail.waitFor({ timeout: 60000 });
    await movie.card(page, 'mail.new');
    await movie.ready(page, { go: () => mail.click() });
    // A list left from an earlier reset can point at a mail that is gone: refresh once.
    const gone = page.getByText(/^\s*(Niet gevonden|Not found)\s*$/).first();
    if (await gone.isVisible().catch(() => false)) {
      movie.log('the mail was not found; Mail refreshed');
      await movie.ready(page, { go: () => page.reload(), until: mail });
      await movie.ready(page, { go: () => mail.click() });
    }
    await movie.card(page, 'mail.read');
  });
  await movie.step('link', page, async () => {
    // The Koppelingen panel; its button sits in the mail's header.
    const panel = page.locator('.or-mail-sidebar');
    await movie.ready(page, {
      go: async () => {
        if (!(await panel.isVisible().catch(() => false))) await page.locator('.or-mail-connections-button').first().click();
      },
      until: panel,
    });
    await panel.waitFor({ timeout: 30000 });
    await movie.card(page, 'link.panel');
    // The plus next to 'Koppelen aan' creates from the mail: a menu of kinds,
    // the case kind named in the reader's language ('Nieuwe zaak').
    const plus = panel.locator('[data-testid="or-connect-create"]');
    const trigger = plus.getByRole('button', { name: /^\s*(Nieuw vanuit deze e-mail|New from this e-?mail)\s*$/i })
      .or(panel.locator('[data-testid="or-connect-create"] button, button[data-testid="or-connect-create"]'))
      .or(panel.locator('.or-connect-row__create button'))
      .first();
    await trigger.waitFor({ timeout: 30000 });
    await trigger.scrollIntoViewIfNeeded();
    await movie.uncard(page);
    await trigger.click();
    // With one kind on offer the plus is that kind's button and opens the dialog itself.
    const kind = page.getByRole('menuitem', { name: /^\s*(Nieuwe zaak|New case)\s*$/i });
    await movie.appears(kind.or(page.locator('[role=dialog]')), 5000);
    if (await kind.first().isVisible().catch(() => false)) {
      await movie.card(page, 'link.create');
      await movie.uncard(page);
      await kind.first().click();
    }
  });
  await movie.step('case-form', page, async () => {
    // Dossiq's own New case dialog, seeded from the mail.
    const dialog = page.locator('[role=dialog]').last();
    const type = field(dialog, 'Zaaktype|Case type').locator('input[type=search]').first();
    await type.waitFor({ timeout: 30000 });
    await movie.pause(page, 1000);
    await movie.card(page, 'caseForm.type', 2000);
    await type.click();
    await type.pressSequentially('College', { delay: 80 });
    const option = page.locator('.vs__dropdown-menu li').filter({ hasText: 'College-besluit' }).first();
    await option.waitFor({ timeout: 15000 });
    await movie.pause(page, 800);
    await option.click();
    await movie.pause(page, 1500);
    // The case type may fill the title with its own name: the case gets the movie's title.
    const title = field(dialog, 'Titel|Title').locator('input').first();
    await title.click();
    await title.press('Control+A');
    await title.pressSequentially(TITLE, { delay: 45 });
    await movie.pause(page, 800);
    await fillRequired(movie, page, dialog);
    await movie.card(page, 'caseForm.create');
    await movie.uncard(page);
    const saved = page.waitForResponse((r) => r.request().method() === 'POST'
      && /\/api\/objects\/[^/]+\/[^/?]+(\?|$)/.test(r.url()) && r.ok(), { timeout: 60000 }).catch(() => null);
    await dialog.getByRole('button', { name: /^\s*(Zaak aanmaken|Create case)\s*$/ }).last().click();
    // The duplicate check may ask first: the earlier Woo request is about the same cycle path.
    const anyway = page.getByRole('button', { name: /^\s*(Toch aanmaken|File it anyway)\s*$/ });
    if (await movie.appears(anyway, 5000)) {
      const reason = page.locator('[role=dialog]').last().locator('textarea');
      if (await reason.count()) await reason.first().fill('Nieuw collegebesluit, los van het Woo-verzoek.');
      await anyway.first().click();
    }
    const response = await saved;
    const body = response ? await response.json().catch(() => ({})) : {};
    if (/College|Lindelaan/.test(JSON.stringify(body).slice(0, 20000))) {
      caseId = body.id || (body['@self'] || {}).id || '';
    }
    await movie.ready(page);
    await movie.card(page, 'caseForm.filed');
  });
  for (let i = 0; !caseId && i < 10; i++) {
    caseId = await caseByTitle(movie);
    if (!caseId) await new Promise((r) => setTimeout(r, 3000));
  }
  if (!caseId) throw new Error(`no case '${TITLE}' found after the create`);
  movie.log('case', caseId);
  return caseId;
}

// The values for fields a case type requires, by label. The dialog offers a
// 'Vul in: <label>' link for each required field that is still empty.
const REQUIRED = { Portefeuillehouder: 'Karin Verbeek' };

async function fillRequired(movie, page, dialog) {
  const create = dialog.getByRole('button', { name: /^\s*(Zaak aanmaken|Create case)\s*$/ }).last();
  for (let i = 0; i < 5 && await create.isDisabled().catch(() => false); i++) {
    const link = dialog.getByText(/^\s*(Vul in|Fill in):\s*/).first();
    if (!(await link.count())) break;
    const label = (await link.innerText()).replace(/^\s*(Vul in|Fill in):\s*/, '').trim();
    const value = REQUIRED[label] || 'Karin Verbeek';
    movie.log('required field', label);
    await link.click();
    await movie.pause(page, 800);
    const box = field(dialog, label);
    const search = box.locator('input[type=search]').first();
    if (await search.count()) {
      await search.click();
      await search.pressSequentially(value.split(' ')[0], { delay: 80 });
      const option = page.locator('.vs__dropdown-menu li').filter({ hasText: value }).first();
      const any = page.locator('.vs__dropdown-menu li').first();
      await ((await movie.appears(option, 8000)) ? option : any).click();
    } else {
      const input = box.locator('input, textarea').first();
      await input.click();
      await input.pressSequentially(value, { delay: 45 });
    }
    await movie.pause(page, 1000);
  }
}

// Lars opens the case and makes the collegeadvies from its document type.
async function larsMakesAdvice(movie, page, caseUrl) {
  await movie.step('case', page, async () => {
    await movie.openCase(page, TITLE, caseUrl, { until: page.getByText(TITLE) });
    await movie.card(page, 'case.open');
  });
  await movie.step('new-document', page, async () => {
    const tab = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /^\s*Bestanden/ }).first();
    const make = page.getByRole('button', { name: /^\s*Nieuw document\s*$/ }).first();
    await movie.ready(page, {
      go: async () => {
        if (await movie.appears(tab, 10000)) await tab.click();
        else await page.goto(`${caseUrl}?_tab=case-files`);
      },
      until: make,
    });
    await make.waitFor({ timeout: 30000 });
    await movie.card(page, 'document.new');
    await movie.uncard(page);
    await make.click();
    const dialog = page.locator('[role=dialog]').last();
    await dialog.getByText('Collegeadvies').first().waitFor({ timeout: 30000 });
    await movie.pause(page, 1000);
    await movie.card(page, 'document.type');
    await movie.uncard(page);
    await dialog.locator('[data-testid=starting-document-make]').click();
  });
}

// Off camera: waits until Collabora shows its toolbar and the page. A cold
// editor has taken minutes after a reset; one reload when it does not come.
async function waitForEditor(movie, page) {
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 180; i++) {
      await movie.pause(page, 1000);
      const editor = page.frames().find((f) => f.name() === 'collaboraframe' || /\/browser\/[^/]+\/cool\.html/.test(f.url()));
      const ready = editor && await editor.evaluate(() => {
        const shown = (el) => !!el && el.offsetParent !== null;
        const toolbar = document.querySelector('#toolbar-up, #main-menu, .notebookbar-scroll-wrapper');
        const page = document.querySelector('#document-container canvas, #document-container .leaflet-layer');
        const busy = document.querySelector('#busy-overlay, .jsdialog-overlay, .cool-annotation-busy');
        return shown(toolbar) && !!page && !shown(busy);
      }).catch(() => false);
      if (ready) {
        await movie.pause(page, 800);
        await movie.hideEditorTips(editor);
        // The recording lags a few tenths of a second: the next shot starts after the tips are gone on screen too.
        await movie.pause(page, 1000);
        return editor;
      }
    }
    movie.log('the editor did not show its toolbar, reloading');
    await page.reload();
  }
  throw new Error('the editor did not open');
}

// Lars writes a line of advice in the document and goes back to the case.
async function larsWritesAdvice(movie, page, editor, caseUrl) {
  await movie.step('document', page, async () => {
    await movie.pause(page, 1500);
    // The editor's first-visit tips ('Nieuw') and notices.
    await movie.hideEditorTips(editor);
    await movie.card(page, 'document.open');
    await movie.uncard(page);
    await page.mouse.click(800, 450);
    await movie.pause(page, 600);
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type(ADVICE, { delay: 50 });
    await movie.pause(page, 800);
    await movie.card(page, 'document.typed');
    await movie.openCase(page, TITLE, caseUrl, { until: page.getByRole('button', { name: 'Volgende stap' }) });
  });
}

// A lifecycle act in the case's acts dialog: picks the act, types a reason,
// picks a result when the act asks one, shows the card and confirms.
async function act(movie, page, choice, reason, card, outcome = '') {
  const dialog = page.locator('[data-testid=case-acts-dialog]');
  const option = dialog.getByText(choice, { exact: true }).first();
  await option.waitFor({ timeout: 20000 });
  await movie.pause(page, 1000);
  await option.click();
  await movie.pause(page, 1000);
  const text = dialog.locator('textarea').first();
  if (await movie.appears(text, 5000)) await text.pressSequentially(reason, { delay: 35 });
  const result = dialog.locator('[data-testid=case-act-result-picker] input[type=search], [data-testid=case-act-result-picker] input').first();
  if (await result.count()) {
    await result.click();
    await movie.pause(page, 800);
    const options = page.locator('.vs__dropdown-menu li');
    movie.log('result options:', (await options.allInnerTexts()).join(' | '));
    await (outcome ? options.filter({ hasText: outcome }) : options).first().click();
    await movie.pause(page, 800);
  }
  await movie.card(page, card);
  await movie.uncard(page);
  await dialog.locator('[data-testid=case-acts-confirm]').click();
  await dialog.waitFor({ state: 'hidden', timeout: 30000 }).catch(() => movie.log('the acts dialog stayed open'));
  await movie.settle(page, 5000, 1500);
}

// Opens the acts dialog through Volgende stap. The edit can leave the case
// locked to Lars, which blocks the next action: Unlock when it is offered.
async function nextStep(movie, page) {
  const dialog = page.locator('[data-testid=case-acts-dialog]');
  for (let attempt = 0; attempt < 2; attempt++) {
    const unlock = page.getByRole('button', { name: /^\s*(Unlock|Ontgrendelen)\s*$/ });
    if (await unlock.count()) {
      await unlock.first().click();
      await movie.pause(page, 2000);
    }
    await page.getByRole('button', { name: 'Volgende stap' }).last().click();
    if (await movie.appears(dialog, 15000)) return;
    movie.log('no acts dialog, reloading the case');
    await movie.ready(page, { go: () => page.reload() });
  }
  throw new Error('the acts dialog did not open');
}

// Opens the acts dialog through Meer > Levensloop.
async function lifecycle(movie, page) {
  const dialog = page.locator('[data-testid=case-acts-dialog]');
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.getByRole('button', { name: /^\s*(Meer|More)\s*$/ }).first().click();
    await movie.pause(page, 1000);
    // The item reads 'Levensloop: wat kan er met deze zaak'.
    await page.getByRole('menuitem', { name: /^\s*(Levensloop|Lifecycle)\b/ })
      .or(page.locator('[role=menu]').getByText(/^\s*(Levensloop|Lifecycle)\b/))
      .first().click();
    if (await movie.appears(dialog, 15000)) return;
    movie.log('no acts dialog, reloading the case');
    await movie.ready(page, { go: () => page.reload() });
  }
  throw new Error('the acts dialog did not open');
}

async function larsOffers(movie, page) {
  await movie.step('offer', page, async () => {
    await movie.card(page, 'offer.start');
    await movie.uncard(page);
    await nextStep(movie, page);
    await act(movie, page, 'Ter parafering aanbieden', 'Collegeadvies verlichting fietspad Lindelaan is klaar voor paraaf.', 'offer.confirm');
    await movie.card(page, 'offer.done');
  });
}

// Signs an actor in and opens the case, with the actor's name card.
async function openCase(movie, page, who, caseUrl) {
  await movie.step(`${who}-login`, page, async () => {
    await signIn(movie, page, who);
    await movie.openCase(page, TITLE, caseUrl, { until: page.getByText(TITLE) });
    await movie.introduce(page);
  });
}

async function marleenInitials(movie, page, caseUrl) {
  await openCase(movie, page, 'marleen', caseUrl);
  await movie.step('initial', page, async () => {
    await movie.card(page, 'initial.open');
    await movie.uncard(page);
    await lifecycle(movie, page);
    await act(movie, page, 'Paraferen en agenderen voor het college', 'Akkoord, op de agenda van de collegevergadering.', 'initial.confirm');
    await movie.card(page, 'initial.done');
  });
}

async function karinDecides(movie, page, caseUrl) {
  await openCase(movie, page, 'karin', caseUrl);
  await movie.step('decide', page, async () => {
    await movie.card(page, 'decide.open');
    await movie.uncard(page);
    await lifecycle(movie, page);
    await act(movie, page, 'Besluit van het college vastleggen', 'Het college stemt in met de verlichting van het fietspad.', 'decide.confirm', 'Besluit genomen');
  });
  await movie.step('decision', page, async () => {
    // The closed case opens on its Besluiten tab, which holds the decision.
    const decision = page.getByText(/Collegebesluit:/).first();
    await movie.ready(page, { go: () => page.goto(`${caseUrl}?_tab=case-decisions-panel`), until: page.getByText(TITLE) });
    if (!(await decision.isVisible().catch(() => false))) {
      const tab = page.locator('#app-content, #app-content-vue, main').getByRole('tab', { name: /^\s*Besluiten/ }).first();
      if (await movie.appears(tab, 5000)) await movie.ready(page, { go: () => tab.click(), until: decision });
    }
    await movie.card(page, 'decision.closed');
    if (await movie.appears(decision, 20000)) {
      await decision.scrollIntoViewIfNeeded().catch(() => {});
    } else {
      movie.log('decision not seen on the case page');
    }
    await movie.ready(page);
    movie.poster(page);
    await movie.card(page, 'decision.recorded');
  });
}

async function record(movie) {
  let failed = false;
  try {
    const lars = await movie.actor('lars');
    const caseId = await movie.shot('lars', () => larsMailToCase(movie, lars));
    const caseUrl = `${movie.base}/apps/dossiq/cases/${caseId}`;
    await movie.shot('lars', () => larsMakesAdvice(movie, lars, caseUrl));
    // The editor's start stays out of the movie.
    const editor = await waitForEditor(movie, lars);
    await movie.shot('lars', async () => {
      await larsWritesAdvice(movie, lars, editor, caseUrl);
      await larsOffers(movie, lars);
    });
    const marleen = await movie.actor('marleen');
    await movie.shot('marleen', () => marleenInitials(movie, marleen, caseUrl));
    const karin = await movie.actor('karin');
    await movie.shot('karin', () => karinDecides(movie, karin, caseUrl));
  } catch (e) {
    failed = true;
    movie.log('stopped', e.message.split('\n')[0]);
    await movie.snapshot('stopped');
  }
  await movie.finish();
  process.exit(failed ? 1 : 0);
}

module.exports = { record };

if (require.main === module) record(new Movie(__dirname));
