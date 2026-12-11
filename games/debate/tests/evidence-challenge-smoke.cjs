// Usage: node tests/evidence-challenge-smoke.cjs <HTTP or file URL>
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function check(browser, url, language, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(8000);
  try {
    const link = new URL(url);
    link.searchParams.set('lang', language);
    link.searchParams.set('seed', '1');
    await page.goto(link.href);
    const $ = s => page.locator(s);
    const action = id => $('[data-ga-action="' + id + '"]');
    const state = () => page.evaluate(() => window.__GA__.state());
    await action('play-claim-0').waitFor();
    await $('#motion-select').selectOption('3');
    for (const id of ['play-claim-2','play-evidence-2','play-reasoning-2','submit-argument','hear-opponent']) {
      await action(id).click();
    }
    await action((await state()).currentFallacy.counter).click();
    await $('#btn-continue').click();
    const zh = language === 'zh-CN';
    assert.equal(await $('#challenge-title').innerText(), zh ? '证据挑战' : 'Evidence Challenge');
    assert.match(await $('#challenge-quote').innerText(), zh ? /校车线路的辩论结束了.*同一次试点的成绩/ : /bus-route debate is over.*follow-up about grades/);
    assert.match(await $('#challenge-prompt').innerText(), zh ? /另一组的草稿/ : /written by another team/);
    assert.equal(await $('#challenge-title:focus').count(), 1);
    if (width >= 700) {
      // Tab from the heading enters the controls, Shift+Tab from first wraps to the language toggle.
      await page.keyboard.press('Tab');
      assert.equal(await action('challenge-question-scores').evaluate(el => el === document.activeElement), true);
      await page.keyboard.press('Shift+Tab');
      assert.equal(await $('#challenge-lang:focus').count(), 1);
    }
    assert.equal(await $('#challenge-record').isVisible(), false);
    assert.equal(await action('challenge-record-caution').count(), 0);
    await action('challenge-question-bus').click();
    assert.equal(await $('#challenge-record').isVisible(), false);
    await action('challenge-question-scores').click();
    const baselineDraft = await $('#challenge-draft').innerText();
    const original = await state();
    assert.match(await $('#challenge-record').innerText(), zh ? /试点期间 2 次/ : /during: 2 sessions/);
    assert.equal(await action('challenge-submit').count(), 0);

    // Only the authored fact changes. The same visible card is now unsupported.
    await page.evaluate(s => window.__GA__.restore(s), {
      ...original, evidenceChallenge: { ...original.evidenceChallenge, record: { tutoringBefore: 0, tutoringAfter: 0 } }
    });
    assert.match(await $('#challenge-record').innerText(), zh ? /试点期间 0 次/ : /during: 0 sessions/);
    await action('challenge-record-caution').click();
    await action('challenge-submit').click();
    assert.equal((await state()).evidenceChallenge.result, null);
    assert.equal((await state()).playerScore, original.playerScore);
    await page.evaluate(s => window.__GA__.restore(s), original);

    await action('challenge-tutoring-proof').click();
    await action('challenge-submit').click();
    assert.equal(await $('#challenge-draft').innerText(), baselineDraft);
    assert.match(await $('#challenge-prompt').innerText(), zh ? /再试一次/ : /once more/);
    await action('challenge-record-caution').click();
    await $('#challenge-lang').click();
    await page.waitForFunction(expected => document.documentElement.lang === expected, zh ? 'en' : 'zh-CN');
    assert.equal(await action('challenge-record-caution').getAttribute('aria-pressed'), 'true');
    assert.equal((await state()).evidenceChallenge.attempts.length, 1);
    await action('challenge-submit').click();
    assert.equal((await state()).playerScore, original.playerScore + 5);
    await action('challenge-continue').click();
    assert.equal(await $('#round-val').innerText(), '2');
    await $('#round-history-title').click();
    const history = await $('#round-history-list').innerText();
    assert.match(history, zh ? /Original draft[\s\S]*Revised draft/ : /原始草稿[\s\S]*修改后的草稿/);
    assert.match(history, zh ? /during: 2 sessions/ : /试点期间 2 次/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    assert.deepEqual(errors, []);
    console.log(language, width, height, 'investigation, revision, challenge history, and changed-fact rejection passed');
  } finally {
    await page.close();
  }
}
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.ARENA_BROWSER_EXECUTABLE });
  try {
    for (const language of ['en', 'zh-CN'])
      for (const [w,h] of [[1280,860],[390,844]]) await check(browser,process.argv[2],language,w,h);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
