// Usage: node tests/homework-evidence-smoke.cjs <game URL>
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.ARENA_BROWSER_EXECUTABLE});
  try {
    for (const lang of ['en','zh-CN']) for (const [width,height] of [[1021,467],[390,844]]) {
      const page = await browser.newPage({viewport:{width,height}, isMobile:width<700});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const url = new URL(process.argv[2]);
      url.searchParams.set('lang',lang);
      await page.goto(url.href);
      const $ = s => page.locator(s);
      const card = id => $('[data-ga-action="'+id+'"]');
      const zh = lang === 'zh-CN';
      assert.match(await $('#motion-against-text').innerText(), zh
        ? /科学项目.*连续超过 45 分钟/ : /science project.*45 uninterrupted minutes/);
      assert.equal(await $('#opponent-turn-cer').isVisible(),false);
      const claim = await card('play-claim-0').locator('svg path').getAttribute('d');
      await card('play-claim-0').click();
      assert.equal(await $('#player-hand .evidence').count(),3);
      const icons = await $('#player-hand .evidence svg path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d')));
      assert.equal(new Set(icons).size,1);
      assert.notEqual(icons[0],claim);
      assert.match(await card('play-evidence-8').innerText(), zh ? /模拟测试.*科学项目.*第二天/ : /simulated test of a science project.*overnight/);
      assert.match(await card('play-evidence-4').innerText(), zh ? /20 名学生里有 14 人/ : /14 of 20 students/);
      assert.doesNotMatch(await card('play-evidence-4').innerText(), zh ? /没有比较|没试过/ : /did not compare|neither tried/);
      await card('play-evidence-4').click();
      const reasoning = await card('play-reasoning-0').locator('svg path').getAttribute('d');
      assert.notEqual(reasoning,icons[0]);
      await card('play-reasoning-0').click();
      await $('#btn-submit').click();
      await $('#btn-hear-opponent').click();
      await $('#modal-judge-title').click();
      assert.match(await $('#modal-judge-feedback [data-judge="evidence"]').innerText(), zh ? /没有比较实行和不实行/ : /did not compare what happened with and without/);
      assert.equal(await $('#player-score-val').innerText(),'0');
      assert.deepEqual(errors, []);
      console.log(lang,width,height,'premise, neutral evidence icons, and feedback passed');
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
