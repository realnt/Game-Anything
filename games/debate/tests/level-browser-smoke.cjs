const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.ARENA_BROWSER_EXECUTABLE});
  try {
    for (const lang of ['zh-CN','en']) for (const [width,height] of [[390,844],[1280,860]]) {
      const ctx=await browser.newContext({viewport:{width,height},isMobile:width<700,hasTouch:width<700});
      const page=await ctx.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const url=new URL(process.argv[2]);
      url.searchParams.set('lang',lang);
      await page.goto(url.href);
      const zh=lang==='zh-CN';
      const $=s=>page.locator(s);
      const choice=id=>$('[data-ga-action="choose-'+id+'"]');
      const heading=$('#level-title');
      const action=$('#action');
      const review=$('#feedback');
      const select=async id=>{await choice(id).click();await action.click();};
      assert.match(await heading.innerText(),zh?/真的试过/:/real test/);
      assert.equal(await action.isEnabled(),false);
      assert.equal(await $('#opponent').innerText().then(t=>t.includes(zh?'模型':'model')),false);
      await select('fatigue-survey');
      assert.match(await review.innerText(),zh?/没有告诉我们/:/not comparing/);
      await action.click();
      await select('cap-trial');
      assert.match(await review.innerText(),zh?/不能证明/:/not proof/);
      await action.click();
      assert.match(await heading.innerText(),zh?/科学项目/:/project objection/);
      assert.match(await $('#opponent').innerText(),zh?/重新搭/:/rebuild/);
      await select('cap-trial');
      assert.match(await review.innerText(),zh?/没检验这个项目/:/never checks/);
      await action.click();
      await select('project-log');
      await action.click();
      assert.match(await $('#selected-record').innerText(),/38.*34/);
      await select('all-projects');
      assert.match(await review.innerText(),zh?/只检验了这一个项目/:/Only this project/);
      await $('#language').click();
      assert.equal(await $('html').getAttribute('lang'),zh?'en':'zh-CN');
      assert.equal(await review.isVisible(),true);
      await $('#language').click();
      await action.click();
      await select('no-rebuild');
      await action.click();
      assert.match(await $('#result-title').innerText(),zh?/通关/:/Case closed/);
      assert.equal(await $('#progress .done').count(),2);
      await $('#replay').click();
      assert.match(await heading.innerText(),zh?/真的试过/:/real test/);
      assert.equal(await $('#progress .done').count(),0);
      assert.equal(await $('body').evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(lang,width,height,'both levels, failed paths, locale switch and replay passed');
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
