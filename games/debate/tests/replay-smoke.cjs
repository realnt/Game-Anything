// Usage: node tests/replay-smoke.cjs <served or file:// game/index.html URL>
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const url = new URL(process.argv[2] || 'http://127.0.0.1:8000/game/index.html');
  url.searchParams.set('lang', 'zh-CN');
  url.searchParams.delete('seed');
  const browser = await chromium.launch({ executablePath: process.env.ARENA_BROWSER_EXECUTABLE });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url.href);
    await page.locator('[data-ga-action="play-claim-0"]').waitFor();
    const click = selector => page.locator(selector).click();
    const opening = () => page.evaluate(() => ({
      hand: window.__GA__.state().hand.map(card => card.id).join(','),
      seed: window.__GA__.state().seed
    }));
    assert.match(await page.locator('#ui-scenario').innerText(), /虚构/);
    const first = await opening();
    const starts = [first];
    let previousFallacy;
    for (let match = 0; match < 2; match++) {
      await page.locator('#motion-select').selectOption('4');
      let leadType;
      for (let round = 1; round <= 5; round++) {
        await click('[data-ga-action="play-claim-3"]');
        await click('[data-ga-action="play-evidence-3"]');
        await click('[data-ga-action="play-reasoning-3"]');
        await click('#btn-submit');
        await click('#btn-hear-opponent');
        const turn = await page.evaluate(() => window.__GA__.state().currentFallacy);
        if (round === 1) leadType = turn.fallacyType;
        assert.equal(turn.topic,4);
        await click('[data-ga-action="' + turn.counter + '"]');
        await click('#btn-continue');
      }
      assert.equal(await page.locator('#modal-gameover').isVisible(),true);
      const previous = starts.at(-1);
      if (match) assert.notEqual(leadType,previousFallacy);
      previousFallacy = leadType;
      await click('#btn-restart');
      const next = await opening();
      assert.notEqual(next.hand,previous.hand);
      assert.notEqual(next.seed % 3,previous.seed % 3);
      starts.push(next);
    }

    await page.locator('#motion-select').selectOption('4');
    await click('[data-ga-action="play-claim-3"]');
    await click('[data-ga-action="play-evidence-7"]');
    await click('[data-ga-action="play-reasoning-3"]');
    await click('#btn-submit');
    const reason = await page.locator('#judge-feedback li[data-judge="evidence"]').textContent();
    assert.match(reason,/没有测量/);
    assert.equal(await page.evaluate(() => window.__GA__.state().validSubmissions),0);
    assert.deepEqual(errors,[]);
    console.log('Two replays changed the visible hand and fallacy order; library topic stayed available; weak evidence was explained.');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
