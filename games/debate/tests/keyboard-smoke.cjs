// Run against a locally served game with: node tests/keyboard-smoke.cjs <game URL>
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const url = new URL(process.argv[2] || 'http://127.0.0.1:8000/game/index.html');
  url.searchParams.set('lang', 'en');
  url.searchParams.set('seed', '1');
  const browser = await chromium.launch({ executablePath: process.env.ARENA_BROWSER_EXECUTABLE });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url.href);
    await page.locator('#player-hand button:enabled').first().waitFor();

    const focused = selector => page.evaluate(selector => document.activeElement.matches(selector), selector);
    async function tabTo(selector) {
      for (let i = 0; i < 45; i++) {
        if (await focused(selector)) return;
        await page.keyboard.press('Tab');
      }
      assert.fail('Keyboard could not reach ' + selector);
    }

    await tabTo('[data-ga-action="play-claim-0"]');
    for (const correct of ['slippery', 'adhominem', 'strawman', 'none', 'slippery']) {
      assert.ok(await focused('#player-hand button.claim:enabled'));
      await tabTo('[data-ga-action="play-claim-0"]');
      await page.keyboard.press('Enter');
      assert.ok(await focused('#player-hand button.evidence:enabled'));
      await tabTo('[data-ga-action="play-evidence-0"]');
      await page.keyboard.press('Enter');
      assert.ok(await focused('#player-hand button.reasoning:enabled'));
      await tabTo('[data-ga-action="play-reasoning-0"]');
      await page.keyboard.press('Enter');
      assert.ok(await focused('#btn-submit'));

      await page.keyboard.press('Enter');
      assert.ok(await focused('#modal-judge-title'));
      assert.equal(await page.getByRole('dialog', { name: 'Opponent’s argument' }).count(), 1);
      await page.keyboard.press('Shift+Tab');
      assert.ok(await focused('#btn-hear-opponent'));
      await page.keyboard.press('Tab');
      assert.ok(await focused('#modal-judge-title'));
      await tabTo('#btn-hear-opponent');
      await page.keyboard.press('Enter');
      await tabTo('#btn-counter-' + correct);
      await page.keyboard.press('Enter');
      assert.ok(await focused('#btn-continue'));
      await page.keyboard.press('Tab');
      assert.ok(await focused('#btn-continue'));
      await page.keyboard.press('Enter');
    }
    assert.ok(await focused('#final-history-title'));
    await tabTo('#btn-restart');
    await page.keyboard.press('Enter');
    assert.ok(await focused('[data-ga-action="play-claim-0"]'));
    assert.equal(await page.locator('#round-val').innerText(), '1');
    assert.deepEqual(errors, []);
    console.log('Keyboard-only five-round match, dialog wrapping and restart passed.');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
