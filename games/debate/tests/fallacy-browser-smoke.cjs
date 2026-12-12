const assert=require('node:assert/strict');
const {chromium}=require('playwright');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.ARENA_BROWSER_EXECUTABLE});
 try {
  for(const lang of ['en','zh-CN'])for(const [width,height] of [[1280,860],[390,844]]){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:width<700,hasTouch:width<700});
   const page=await ctx.newPage(), errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   const url=new URL(process.argv[2]);url.searchParams.set('lang',lang);
   await page.goto(url.href);
   const $=s=>page.locator(s);
   for(const id of ['cap-trial','project-log','no-rebuild','classroom-notice']){
    if(id==='classroom-notice')await $('[data-ga-action="press"]').click();
    await $('[data-ga-action="choose-'+id+'"]').click();
    await $('[data-ga-action="check"]').click();
    await $('[data-ga-action="advance"]').click();
   }
   await $('#fallacy-practice').click();
   const next=$('#next'), pick=id=>$('[data-answer="'+id+'"]');
   assert.equal(await pick('direct').count(),0);
   await $('#guide summary').click();
   assert.equal(await $('#codex section').count(),4);
   assert.equal(await $('#codex strong').count(),0);
   await $('#guide summary').click();
   await pick('guided').click();
   assert.equal(await $('#responses button').count(),0);
   await next.click();
   assert.equal(await $('#responses button').count(),4);
   await pick('sound').click();
   assert.match(await $('#review').innerText(),lang==='en'?/one-month limit is not a ban/:/不是取消全部作业/);
   await next.click();
   await pick('personal').click();
   assert.match(await $('#review').innerText(),lang==='en'?/Straw man/:/稻草人谬误/);
   await $('#lang').click();
   assert.equal(await $('html').getAttribute('lang'),lang==='en'?'zh-CN':'en');
   await $('#lang').click();
   await next.click();
   for(const [id,family] of [['personal','target'],['tradition','pressure'],['emotion','pressure'],['sound','sound'],['sample','evidence'],['cause','evidence'],['slope','inference'],['either','inference']]){
    if(id!=='sound')await next.click();
    await pick(family).click();await next.click();
    if(id!=='sound'){await pick(id).click();await next.click();}
   }
   assert.match(await $('#scenario').innerText(),/8 \/ 9/);
   await next.click();
   await pick('direct').click();
   const original=await $('#scenario blockquote').innerText();
   await pick('personal').click();await next.click();
   for(const id of ['personal','tradition','emotion','sound','sample','cause','slope','either']){
    assert.equal(await $('#responses button').count(),4);
    await pick(id).click();await next.click();
   }
   await next.click();await pick('review').click();
   assert.notEqual(await $('#scenario blockquote').innerText(),original);
   await pick('strawman').click();await next.click();
   assert.match(await $('#scenario').innerText(),/1 \/ 1/);
   assert.equal(await $('html').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);
   console.log(lang,width,height,'case entry, guide, all items, no-hint, feedback and alternate review passed');
   await ctx.close();
  }
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
