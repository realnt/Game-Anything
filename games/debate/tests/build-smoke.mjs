// Run from the repository root after both builds. Requires Playwright Chromium.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

assert.deepEqual(await readdir('dist-offline'), ['OPEN_ME.html']);
assert.deepEqual((await readdir('dist')).sort(), ['assets', 'index.html']);
const assets = await readdir('dist/assets');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' };
const routes = new Map([['/', 'dist/index.html']]);
for (const name of assets) {
  assert.match(name, /^[\w-]+-[\w]+\.(js|webp|css)$/);
  routes.set('/assets/' + name, 'dist/assets/' + name);
}
for (const file of ['dist-offline/OPEN_ME.html', ...routes.values()]) {
  if (!file.endsWith('.webp')) assert.doesNotMatch(await readFile(file, 'utf8'), /sourceMappingURL|runSelfTests|m-run-tests/);
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined });
const server = createServer(async (req, res) => {
  const file = routes.get(req.url);
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': types[extname(file)] });
  res.end(await readFile(file));
});
try {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const web = 'http://127.0.0.1:' + server.address().port + '/';
  for (const offline of [false, true]) for (const width of [390, 1280]) for (const lang of ['zh', 'en']) {
    const reducedMotion = (width === 390) !== (lang === 'en') ? 'reduce' : 'no-preference';
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width === 390, reducedMotion });
    page.setDefaultTimeout(6000);
    const errors = [], urls = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => urls.push(r.url()));
    page.on('requestfailed', r => errors.push(r.url()));
    page.on('response', r => { if (!r.ok()) errors.push(r.url()) });
    await page.context().setOffline(offline);
    await page.goto(offline ? pathToFileURL(resolve('dist-offline/OPEN_ME.html')).href : web);
    const hit = q => width === 390 ? page.tap(q) : page.click(q);
    if (lang === 'en') await hit('#cover-lang-btn');
    await page.locator('.cover-art img').evaluate(img => img.decode());
    // #68: mute before entering a case, then unmute in Settings without stale controls.
    const mute = lang === 'en' ? 'Mute sound' : '静音';
    const unmute = lang === 'en' ? 'Turn sound on' : '开启声音';
    const label = q => page.locator(q).getAttribute('aria-label');
    assert.equal(await label('#cover-mute'), mute);
    await hit('#cover-mute');
    await page.reload();
    assert.equal(await label('#cover-mute'), unmute);
    await hit('#cover-settings-btn');
    assert.equal(await label('#settings-mute'), unmute);
    await hit('#settings-mute');
    assert.equal(await label('#cover-mute'), mute);
    assert.equal(await page.locator('#m-run-tests').count(), 0);
    await hit('#btn-close-modal');
    // #68: the first visit presents the story, not thirteen extra choices.
    await hit('#open-hub-btn');
    assert.equal(await page.locator('[data-story]:visible').count(), 3);
    assert(await page.locator('[data-story="0"].suggested').isVisible());
    assert.equal(await page.locator('[data-motion]:visible, .hub-card:visible').count(), 0);
    await hit('#btn-back-hub');
    await hit('#start-case1-btn');
    await page.waitForSelector('#dialogue-text');
    await page.locator('#stage-col img').evaluateAll(imgs => Promise.all(imgs.map(i => i.decode())));
    assert.equal(await label('#btn-mute'), mute);
    await hit('#btn-dismiss-clerk');
    if (width === 390) await hit('#btn-mob-ev');
    const score = '[data-sel-ev="ev_score_table"]';
    await hit(score);
    assert.equal(await page.locator(score).innerText(), lang === 'en' ? 'Deselect' : '取消选择');
    await hit(score);
    assert.equal(await page.locator('.ev-item.selected').count(), 0);
    if (width === 390) await hit('#btn-close-drawer');
    await hit('#btn-obj');
    // With the selection cleared, Objection opens the drawer or prompts; never spend a shield.
    assert.equal(await label('#shield-count'), '3/3');
    if (width === 390) await hit('#btn-close-drawer');
    // #68: cancel and Escape leave credibility, selection, testimony and drawer unchanged.
    const present = '[data-pres-ev="ev_score_table"]';
    const first = JSON.parse(await page.locator('#builtin-cases-json').textContent())[0];
    const stage = first.stages[0];
    const target = stage.statements.findIndex(s => s.id === stage.targetStatementId);
    const other = stage.statements.findIndex(s => s.id !== stage.targetStatementId);
    await hit(`[data-sidx="${other}"]`);
    if (width === 390) await hit('#btn-mob-ev');
    const testimony = stage.statements[other].text[lang];
    const exhibit = first.evidence.find(e => e.id === 'ev_score_table').title[lang];
    await hit(score);
    const before = await page.locator('#audience').innerText();
    const progress = () => page.evaluate(() => localStorage.getItem('debate29_book'));
    const beforeProgress = await progress();
    await hit(present);
    const dialog = page.getByRole('dialog', { name: lang === 'en' ? 'Present this record?' : '出示这份材料？' });
    assert(await dialog.isVisible());
    assert.equal(await page.locator('#present-statement').textContent(), `“${testimony}”`);
    assert.equal(await page.locator('#present-record').textContent(), exhibit);
    // #80: show the non-spoiling cost beside the statement and record before confirmation.
    const warning = lang === 'en'
      ? 'If this record does not challenge this statement, you may lose 1 credibility shield.'
      : '如果这份材料不能反驳这条证词，可能会扣 1 枚信誉盾。';
    const description = await dialog.getAttribute('aria-describedby');
    assert(description, 'the confirmation should describe the pairing and its cost');
    assert(await dialog.locator('#' + description).getByText(warning, { exact: true }).isVisible());
    assert.equal(await page.evaluate(() => document.activeElement.id), 'present-cancel');
    assert(await dialog.evaluate(d => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().width <= innerWidth));
    const unchanged = async () => {
      assert.equal(await label('#shield-count'), '3/3');
      assert.equal(await page.locator('#audience').innerText(), before);
      assert.equal(await page.locator(score).getAttribute('aria-pressed'), 'true');
      assert.equal(await progress(), beforeProgress);
      assert.equal(await page.locator('#side-col').evaluate(e => e.classList.contains('open')), width === 390);
    };
    await unchanged();
    await hit('#present-cancel');
    await page.locator('#present-confirm').waitFor({ state: 'detached' });
    await unchanged();
    await hit(present);
    await page.keyboard.press('Escape');
    await page.locator('#present-confirm').waitFor({ state: 'detached' });
    await unchanged();
    if (width === 1280) assert(await page.locator(present).evaluate(e => document.activeElement === e));
    // #92: identical testimony and exhibit through Objection must present the
    // same pre-commit UI; the wrong choice may not reveal itself by routing.
    if (width === 390) await hit('#btn-close-drawer');
    await hit('#btn-obj');
    assert(await dialog.isVisible());
    assert.equal(await page.locator('#present-statement').textContent(), `“${testimony}”`);
    assert.equal(await page.locator('#present-record').textContent(), exhibit);
    assert.equal(await dialog.locator('[data-field]').count(), 2);
    assert.equal(await dialog.locator('#present-submit').count(), 0);
    await hit('[data-field="0"]');
    assert.equal(await label('#shield-count'),'3/3');
    if (width === 390) {
      const oldURL=page.url();
      await page.goBack();
      await dialog.waitFor({state:'detached'});
      assert.equal(page.url(),oldURL);
      assert.equal(await label('#shield-count'),'3/3');
      assert.equal(await progress(),beforeProgress);
      assert.equal(await page.locator(score).getAttribute('aria-pressed'),'true');
      assert(await page.locator('#btn-obj').evaluate(el=>el===document.activeElement));
      await hit('#btn-obj');
      await hit('[data-field="0"]');
    }
    await hit('#quote-field');
    assert.equal(await label('#shield-count'), '2/3');
    assert.equal(await page.locator('.last-ruling').count(),0);
    assert.equal(await page.locator('#stage-pill').innerText(),'1 / 4');
    assert.notEqual(await page.locator('#audience').innerText(), before);
    // A valid record has the same two-field picker; citing once persists the ruling.
    await hit(`[data-sidx="${target}"]`);
    if (width === 390) await hit('#btn-mob-ev');
    await hit('[data-pres-ev="ev_schedule_notice"]');
    assert.equal(await page.locator('#present-statement').textContent(), `“${stage.statements[target].text[lang]}”`);
    assert(await page.locator('#paper-title').isVisible());
    assert.equal(await dialog.locator('[data-field]').count(), 2);
    assert.equal(await dialog.locator('#present-submit').count(), 0);
    // #80: an incorrect citation must not unlock Continue or spend another shield.
    await hit('[data-field="0"]');
    await hit('#quote-field');
    assert.equal(await page.locator('.last-ruling').count(),0);
    assert.equal(await page.locator('#stage-pill').innerText(),'1 / 4');
    assert.equal(await label('#shield-count'), '2/3');
    await hit('[data-field="1"]');
    await hit('#quote-field');
    const next = page.locator('#stage-arrival');
    // Check immediately on DOM attachment, not after waiting for an animation to reveal it.
    assert.equal(await next.evaluate(e => getComputedStyle(e).visibility), 'visible');
    assert.equal(await next.count(), 1);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'stage-arrival');
    await page.waitForFunction(() => {
      const btn = document.querySelector('#stage-arrival').getBoundingClientRect();
      return btn.top >= document.querySelector('header.topbar').getBoundingClientRect().bottom && btn.bottom <= innerHeight;
    });
    const beforeSwitch = await progress();
    assert.match(beforeSwitch, /stage_1_scope/);
    const name = lang === 'en' ? 'Current testimony' : '本轮证词';
    const translated = lang === 'en' ? '本轮证词' : 'Current testimony';
    assert((await next.innerText()).includes(name));
    await page.locator('#btn-lang').focus();
    await page.keyboard.press('Enter');
    assert.equal(await next.evaluate(e => getComputedStyle(e).visibility), 'visible');
    assert((await next.innerText()).includes(translated));
    assert.equal(await page.evaluate(() => document.activeElement.id), 'btn-lang');
    assert.equal(await progress(), beforeSwitch);
    await hit('#btn-lang');
    assert.equal(await page.locator('#btn-next-stage').count(),0);
    assert.match(await page.locator('#stage-pill').innerText(), /2 \/ 4/);
    assert.equal(await page.locator('.last-ruling').getAttribute('data-completed-index'),'0');

    // Actual keyboard CER in Case 01 stage 2: focus and scroll the next testimony once.
    // An intentional focus move made during the rerender must not be undone by
    // the delegated keyboard fallback after the event has finished.
    await hit('[data-sidx="2"]');
    await hit('#btn-hold');
    if (width === 390) await hit('#btn-mob-ev');
    await hit('[data-pres-ev="ev_tutoring_schedule"]');
    await hit('[data-field="0"]');
    await hit('#quote-field');
    for (const id of ['s2_c_ok', 's2_e_ok', 's2_r_bad']) await hit('[data-cid="' + id + '"]');
    const submit = page.locator('#btn-submit-forge');
    await submit.press('Enter');
    assert.equal(await page.locator('.last-ruling').getAttribute('data-completed-index'),'0');
    await hit('[data-cid="s2_r_bad"]');
    await hit('[data-cid="s2_r_ok"]');
    await submit.evaluate(button => {
      const calls = { focus: 0, scroll: 0 };
      const scroll = Element.prototype.scrollIntoView;
      const countFocus = e => { if (e.target.id === 'stage-arrival') calls.focus++; };
      document.addEventListener('focusin', countFocus);
      Element.prototype.scrollIntoView = function(...args) {
        if (this.id === 'stage-arrival') calls.scroll++;
        return scroll.apply(this, args);
      };
      button.addEventListener('click', () => {
        if (document.activeElement.id === 'stage-arrival') {
          document.querySelector('#btn-lang').focus({ preventScroll: true });
        }
      }, { once: true });
      window.finishContinueProbe = () => {
        document.removeEventListener('focusin', countFocus);
        Element.prototype.scrollIntoView = scroll;
        return { ...calls, active: document.activeElement.id };
      };
    });
    await submit.press('Enter');
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.deepEqual(await page.evaluate(() => window.finishContinueProbe()), { focus: 1, scroll: 1, active: 'btn-lang' });
    assert.equal(await next.evaluate(e => getComputedStyle(e).visibility), 'visible');
    const beforeReload = await progress();
    assert.match(beforeReload, /stage_1_scope/);
    assert.match(beforeReload, /stage_2_scores/);
    assert.equal(JSON.parse(beforeReload).wins.filter(x => x.endsWith('/stage_2_scores')).length, 1);
    await page.reload();
    assert(await page.locator('#start-case1-btn').isVisible());
    assert.equal(await progress(), beforeReload);
    await hit('#open-hub-btn');
    for (const [group, button, count, view] of [
      ['#school-debates', '[data-motion]', 9, '.club-talk'],
      ['#more-cases', '[data-play-case]', 4, '#dialogue-text']
    ]) {
      const summary = group + ' > summary';
      const choices = page.locator(group + ' ' + button);
      assert.equal(await choices.count(), count);
      assert(await page.locator(summary).isVisible());
      if (width === 390) await hit(summary);
      else await page.locator(summary).press('Enter');
      assert.equal(await page.locator(group + ' ' + button + ':visible').count(), count);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await hit('#btn-lang');
      await hit('#btn-lang');
      if (width === 390) await choices.first().tap();
      else await choices.first().click();
      await page.locator(view).waitFor();
      await hit('#btn-back-hub');
      assert(await choices.first().isVisible());
      await hit(summary);
      assert.equal(await page.locator('[data-motion]:visible, .hub-card:visible').count(), 0);
    }
    await hit('#extras summary');
    const classic = () => urls.some(u => u.includes('/assets/classic-'));
    assert(!classic());
    await hit('#play-four');
    const frame = page.frameLocator('#four-panel iframe');
    const sound = frame.locator('header button[aria-label]');
    await sound.waitFor();
    assert.equal(await sound.getAttribute('aria-label'), lang === 'en' ? 'Mute sound' : '静音');
    await sound.click();
    assert.equal(await sound.getAttribute('aria-label'), lang === 'en' ? 'Turn sound on' : '开启声音');
    await frame.locator('.choice').first().click();
    assert.equal(await frame.locator('.choice').count(), 3);
    assert.equal(classic(), !offline);
    if (offline) assert(!urls.some(u => /^https?:/.test(u)));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    await page.close();
    console.log(offline ? 'offline' : 'web', width, lang, 'PASS');
  }
} finally {
  server.close();
  await browser.close();
}
