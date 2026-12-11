// Usage: node tests/motion-hand-smoke.cjs <game URL>
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.ARENA_BROWSER_EXECUTABLE });
  try {
    for (const language of ['en','zh-CN']) for (const [width,height] of [[390,844],[1280,860]]) {
      const page = await browser.newPage({ viewport: {width,height}, isMobile: width < 700, hasTouch: width < 700 });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const url = new URL(process.argv[2]);
      url.searchParams.set('lang',language);
      page.setDefaultTimeout(8000);
      const $ = s => page.locator(s);
      const action = id => $('[data-ga-action="' + id + '"]');
      const hand = () => $('#player-hand button').evaluateAll(buttons => buttons.map(b => b.dataset.gaAction).sort());
      for (let i=0;i<4;i++) {
        await page.goto(url.href);
        await action('play-claim-0').waitFor();
        if (i) await $('#motion-select').selectOption(String(i+1));
        assert.deepEqual(await hand(), ['play-claim-'+i]);
        await action('play-claim-'+i).click();
        assert.equal(await $('#motion-select').isVisible(),false);
        assert.deepEqual(await hand(), [i,i+4,i+8].map(n=>'play-evidence-'+n).sort());
        for (const n of [i,i+4,i+8]) {
          const el=action('play-evidence-'+n);
          await el.scrollIntoViewIfNeeded();
          const box = await el.evaluate(b=>{
            const rect=b.getBoundingClientRect();
            return {top:rect.top,bottom:rect.bottom,height:window.innerHeight,width:rect.width};
          });
          assert.ok(box.top>=-1 && box.bottom<=box.height+1 && box.width>0, JSON.stringify({language,i,n,box}));
        }
        await action('play-evidence-'+i).click();
        assert.deepEqual(await hand(), [i,i+4].map(n=>'play-reasoning-'+n).sort());
        await action('play-reasoning-'+i).click();
        assert.deepEqual(await hand(), []);
        assert.match(await $('#ui-hand-title').innerText(), language==='en' ? /ready/ : /陈述/);
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(language,width,height,'all four focused motion hands and viewport checks passed');
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode=1; });
