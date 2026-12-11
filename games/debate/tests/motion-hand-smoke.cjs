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
      for (let i=0;i<9;i++) {
        await page.goto(url.href);
        await action('play-claim-0').waitFor();
        assert.equal(await $('#motion-select option').count(), 9);
        if (i) await $('#motion-select').selectOption(String(i+1));
        const e0 = i < 4 ? i : 12 + 3*(i-4);
        const evidence = i < 4 ? [i,i+4,i+8] : [e0,e0+1,e0+2];
        const r0 = i < 4 ? i : 8 + 2*(i-4);
        const reasoning = i < 4 ? [i,i+4] : [r0,r0+1];
        assert.deepEqual(await hand(), ['play-claim-'+i]);
        await action('play-claim-'+i).click();
        assert.equal(await $('#motion-select').isVisible(),false);
        assert.deepEqual(await hand(), evidence.map(n=>'play-evidence-'+n).sort());
        for (const n of evidence) {
          const el=action('play-evidence-'+n);
          await el.scrollIntoViewIfNeeded();
          const box = await el.evaluate(b=>{
            const rect=b.getBoundingClientRect();
            return {top:rect.top,bottom:rect.bottom,height:window.innerHeight,width:rect.width};
          });
          assert.ok(box.top>=-1 && box.bottom<=box.height+1 && box.width>0, JSON.stringify({language,i,n,box}));
        }
        await action('play-evidence-'+e0).click();
        assert.deepEqual(await hand(), reasoning.map(n=>'play-reasoning-'+n).sort());
        await action('play-reasoning-'+r0).click();
        assert.deepEqual(await hand(), []);
        assert.match(await $('#ui-hand-title').innerText(), language==='en' ? /ready/ : /陈述/);
        if (i >= 4) {
          await $('#btn-submit').click();
          await $('#btn-hear-opponent').click();
          assert.match(await $('#opponent-claim').innerText(), language==='en'
            ? [/family messages/, /generated answers/, /weekend deadlines/, /official uniform/, /same grade/][i-4]
            : [/紧急消息/, /生成的答案/, /周末截止/, /指定校服/, /成员继续同分/][i-4]);
          const guide = $('#fallacy-guide');
          const stage = () => page.evaluate(() => window.__GA__.state());
          const before = await stage();
          assert.equal(await guide.evaluate(el => el.open), false);
          await $('#fallacy-guide-title').click();
          assert.equal(await guide.evaluate(el => el.open), true);
          assert.equal(await $('#fallacy-guide-rows dt').count(), 4);
          assert.match(await $('#fallacy-guide-rows').innerText(), language==='en' ? /Twists a claim.*easier to attack/s : /稻草人谬误.*歪曲/s);
          assert.deepEqual(await stage(), before);
          await $('#fallacy-guide-title').click();
          await action(before.currentFallacy.counter).click();
          await $('#btn-continue').click();
          assert.equal(await $('#round-val').innerText(),'2');
        }
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log(language,width,height,'all nine focused motion hands and new-motion guides passed');
    }
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode=1; });
