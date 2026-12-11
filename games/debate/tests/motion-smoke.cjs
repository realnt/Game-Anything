// Usage: node tests/motion-smoke.cjs <game URL>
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
    const zh = language === 'zh-CN';
    await page.goto(link.href);
    const click = selector => page.locator(selector).click();
    const read = selector => page.locator(selector).innerText();
    const visible = selector => page.locator(selector).isVisible();
    const action = id => '[data-ga-action="' + id + '"]';
    await page.locator(action('play-claim-0')).waitFor();

    assert.match(await read('#motion-title'), zh ? /辩题/ : /Motion/);
    assert.match(await read('#motion-for-text'), /45/);
    assert.match(await read('#motion-for-label'), zh ? /正方/ : /FOR/);
    assert.match(await read('#motion-against-label'), zh ? /陈睿.*反方/ : /Riley Chen.*AGAINST/);
    assert.match(await read('#motion-against-text'), /45/);
    await click('#motion-select');
    await page.locator('#motion-select').selectOption('2');
    const stance = await read('#motion-against-text');
    assert.match(stance, zh ? /挤占谜题练习/ : /take time away from puzzle practice/);
    for (let round = 1; round <= 5; round++) {
      await click(action('play-claim-1'));
      await click(action('play-evidence-9'));
      assert.equal(await read('#motion-against-text'), stance);
      assert.equal(await visible('#motion-opponent'), true);
      const stanceOnScreen = await page.locator('#motion-opponent').evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= window.innerHeight;
      });
      assert.equal(stanceOnScreen, true);
      await click(action('play-reasoning-5'));
      await click('#btn-submit');
      assert.equal(await visible('#opponent-turn-cer'), false);
      await click('#btn-hear-opponent');
      assert.equal(await visible('#opponent-turn-cer'), true);
      assert.equal(await read('#opponent-claim'), stance);
      const counter = await page.evaluate(() => window.__GA__.state().currentFallacy.counter);
      await click(action(counter));
      await click('#btn-continue');
      if (round === 1) {
        assert.match(await read('#judge-review-title'), /\+5/);
        await click('#round-history-title');
        const first = await read('#round-history-list');
        assert.ok(first.includes(stance));
        assert.match(first, zh ? /每节课都保留了完整的 20 分钟/ : /Each class kept all 20 minutes/);
        await click('#round-history-title');
      }
    }
    await click('#final-history-title');
    assert.equal(await page.locator('#final-history-list > li').count(), 5);
    assert.match(await read('#final-history-list'), zh ? /推理/ : /Reasoning/);
    assert.deepEqual(errors, []);
    console.log(language, width, height, 'motion, rebuttal, reveal and both transcripts passed');
  } finally {
    await page.close();
  }
}
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.ARENA_BROWSER_EXECUTABLE });
  try {
    await Promise.all(['en','zh-CN'].flatMap(language =>
      [[1280,860],[390,844]].map(([w,h]) => check(browser,process.argv[2],language,w,h))));
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
