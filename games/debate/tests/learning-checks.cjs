// Run with Node and jsdom installed. This exercises the offline document, not pixel layout.
const {JSDOM,VirtualConsole}=require('jsdom');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../standalone/Debate-Arena-v2.8.html'),'utf8');
for(const width of [390,1280])for(const lang of ['zh','en']){
 const errors=[],vc=new VirtualConsole();
 vc.on("jsdomError",e=>errors.push(e.message));
 const dom=new JSDOM(html,{url:'https://offline.invalid/',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.innerWidth=width;w.innerHeight=844;w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.localStorage.setItem('debate28_lang',lang);w.localStorage.setItem('debate28_speed','instant');w.localStorage.setItem('debate28_muted','true');
 }});
 const doc=dom.window.document, q=s=>doc.querySelector(s),all=s=>[...doc.querySelectorAll(s)];
 const hit=s=>{const b=q(s);assert(b&&!b.disabled,s);b.click();assert.deepEqual(errors,[])};
 const ev=id=>{if(width<768)hit('#btn-mob-ev');hit('[data-pres-ev="ev_'+id+'"]'); if(q('#present-submit'))hit('#present-submit');
  if(q('dialog.paper')){
   if(q('#joint-title')){hit('[data-field="0"]');hit('[data-field="1"]')}
   else hit('[data-field="'+(id==='schedule_notice'?1:0)+'"]');
   hit('#quote-field')
  }
 };
 hit('#cover-settings-btn');hit('#m-run-tests');
 assert(all('.test-row').length>=5);assert.equal(all('.test-row.fail').length,0);
 hit('#btn-close-modal');hit('#open-hub-btn');
 // #32 #39 No duplicated native cases. Classic investigation and drills are optional.
 assert.equal(all('#hub-view .hub-group:not([open])').length,2);
 assert.equal(all('[data-story]').length,3);
 assert.equal(all('[data-motion]').length,9);
 assert.equal(all('[data-play-case]').length,6);
 assert.equal(new Set(all('[data-play-case]').map(b=>b.dataset.playCase)).size,6);
 assert.equal(all('#extras [data-play-arena]').length,6);
 assert(!q('#extras').open && q('#extras #play-four'));
 assert.equal(q('.suggested').dataset.story,'0');
 hit('#school-debates summary');hit('#more-cases summary');
 // #35 Check both names and search by each as well as example.
 hit('#btn-codex');
 const search=value=>{q('#codex-q').value=value;q('#codex-q').oninput()};
 assert.equal(all('.flaw-family').length,4);
 assert.equal(all('[data-flaw]').length,8);
 for(const f of JSON.parse(q('#codex-json').textContent)){
  const sel='[data-flaw="'+f.id+'"]';
  const name=q(sel+' strong').textContent;
  assert(name && name!==f.name[lang]);
  for(const term of [name,f.name[lang],f.example[lang]]){
   search(term);assert(q(sel));search('')
  }
 }
 hit('#btn-close-modal');
 // #36 #37 Intro dismisses on press and can be restored in Settings.
 hit('[data-story="0"]');assert(q('.clerk-guide'));hit('#btn-hold');
 assert(!q('.clerk-guide'));assert.equal(dom.window.localStorage.getItem('debate28_guide_seen'),'1');
 hit('#btn-back-hub');
 for(const c of JSON.parse(q('#builtin-cases-json').textContent)){
  hit('[data-play-case="'+c.id+'"]');
  assert(!q('.clerk-guide'));
  assert.equal(q('.portrait-label').textContent.includes(lang==='zh'?'听证主持人':'Hearing chair'),c.track==='school');
  hit('#btn-back-hub');
 }
 hit('#btn-settings');hit('#restore-guide');hit('#btn-close-modal');
 hit('[data-story="0"]');assert(q('.clerk-guide'));
 ev('schedule_notice');assert(!q('.clerk-guide')&&!q('.shout-overlay'));
 assert(q('#topbar-brand[data-call="objection"]') && q('.last-ruling[data-completed-index="0"]'));
 hit('#btn-back-hub');
 hit('[data-story="2"]');
 ev('sensors');assert.equal(q('#stage-pill').textContent,'2 / 4');hit('[data-sidx="2"]');hit('#btn-hold');ev('subway');
 for(const k of 'cer')hit('[data-cid="ps2_'+k+'_ok"]');
 hit('#btn-submit-forge');assert.equal(q('#stage-pill').textContent,'3 / 4');
 // #38 Identify the disputed sentence by meaning, independent of targetStatementId.
 const disputed=lang==='zh'?'日间销售额肯定也下降':'Daytime sales must have fallen';
 const quotes=all('.stmt-dot').map(b=>{b.click();return q('#dialogue-text').textContent});
 assert.equal(quotes.filter(x=>x.includes(disputed)).length,1);
 hit('[data-sidx="'+quotes.findIndex(x=>x.includes(disputed))+'"]');ev('retail');
 assert.equal(q('#shield-count').getAttribute('aria-label'),'3/3');
 assert(q('.last-ruling del').textContent.includes(disputed));
 assert(q('.last-ruling .ruling-revision').textContent.includes('14%'));
 hit('#btn-back-hub');
 // #33–34 independently check which combinations can pass, in every topic.
 const topics=JSON.parse(q('#club-data').textContent);
 for(const m of topics.motions){
  const open=()=>hit('[data-motion="'+m.id+'"]');
  const card=id=>hit('[data-card="'+id+'"]');
  open();
  const opening=q('.club-talk').textContent;
  hit('#club-press');
  const quote=m.opponent.evidence[lang==='zh'?1:0];
  assert(!opening.includes(quote)&&q('.club-talk').textContent.includes(quote));
  const [first,weak,reply]=m.combinations;
  const hand=all('[data-kind="r"]').map(b=>b.dataset.card);
  assert.equal(hand.length,4);
  const [extra]=hand.filter(k=>![first,weak,reply].some(c=>c.reasoning===k));
  for(const e of [first,weak,reply])for(const reason of hand){
   card(e.evidence);card(reason);hit('#club-submit');
   if(e!==weak && e.reasoning===reason){
    assert(q('.club details'));assert(!q('.club-error'));
    const other=e===first?reply:first;
    card(other.evidence);card(other.reasoning);hit('#club-submit');
    assert(q('#floor-round'));
   }else{
    assert(q('.club-error')&&!q('.club details'));
    if(e===first&&reason===extra)assert.equal(q('.club-error').textContent,topics.cards.reasoning.find(r=>r.id===extra).gap[lang==='zh'?1:0]);
   }
   hit('#btn-back-hub');open();
  }
  hit('#btn-back-hub');
 }
 // Every courtroom, including the four under More cases, still plays through.
 for(const c of JSON.parse(q('#builtin-cases-json').textContent)){
  hit('[data-play-case="'+c.id+'"]');
  for(const stage of c.stages){
   hit('[data-sidx="'+stage.statements.findIndex(x=>x.id===stage.targetStatementId)+'"]');
   if(stage.counterForge)hit('#btn-hold');
   ev(stage.requiredEvidenceId.slice(3));
   if(stage.counterForge){
    const match=stage.counterForge.validCombos[0];
    for(const role of ['claim','evidence','reasoning'])hit('[data-cid="'+match[role]+'"]');
    hit('#btn-submit-forge')
   }
   assert.equal(q('.last-ruling .ruling-revision').textContent,stage.recordDiff.revised[lang]);
   if(q('#shield-count'))assert.equal(q('#shield-count').getAttribute('aria-label'),'3/3');
   assert(!q('#btn-next-stage'));
  }
  if(c.policyHearing){
   assert(!q('#btn-to-hub-end'));
   hit('[data-policy-stance="oppose_now"]');hit('#policy-next');
   hit('[data-policy-record="ev_lunch_arrival_survey"]');hit('#policy-next');
   hit('[data-policy-reason="ask-before-extending"]');hit('#policy-submit');
   assert(q('.policy-result'));hit('#policy-practice');
   assert(q('.rv-pair'));
   const days=q('.rv-pair').textContent;
   const choice=/缺页|missing/.test(days)?2:/统一|Required/.test(days)?1:0;
   hit('[data-verdict="'+choice+'"]');hit('[data-reason="'+choice+'"]');
  }
  hit('#btn-to-hub-end');
 }
 for(const topic of JSON.parse(q('#arena-json').textContent)){
  hit('#extras summary');hit('[data-play-arena="'+topic.id+'"]');
  hit('[data-afal="'+topic.fallacy+'"]');
  for(const c of topic.cards.filter(c=>c.track==='A'))hit('[data-acid="'+c.id+'"]');
  hit('#a-submit');hit('#a-back-hub')
 }
 assert.deepEqual(errors,[]);
 dom.window.close();
 console.log(width,lang,'PASS');
}
