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
 const ev=id=>{if(width<768)hit('#btn-mob-ev');hit('[data-pres-ev="ev_'+id+'"]')};
 hit('#cover-settings-btn');hit('#m-run-tests');
 assert(all('.test-row').length>=5);assert.equal(all('.test-row.fail').length,0);
 hit('#btn-close-modal');hit('#open-hub-btn');
 hit('[data-story="2"]');
 ev('sensors');hit('#btn-next-stage');hit('[data-sidx="2"]');hit('#btn-hold');ev('subway');
 for(const k of 'cer')hit('[data-cid="ps2_'+k+'_ok"]');
 hit('#btn-submit-forge');hit('#btn-next-stage');
 // #38 Identify the disputed sentence by meaning, independent of targetStatementId.
 const disputed=lang==='zh'?'日间销售额肯定也下降':'Daytime sales must have fallen';
 const quotes=all('.stmt-dot').map(b=>{b.click();return q('#dialogue-text').textContent});
 assert.equal(quotes.filter(x=>x.includes(disputed)).length,1);
 hit('[data-sidx="'+quotes.findIndex(x=>x.includes(disputed))+'"]');ev('retail');
 assert.equal(q('#shield-count').getAttribute('aria-label'),'3/3');
 assert(q('.diff-col.orig').textContent.includes(disputed));
 assert(q('.diff-col.rev').textContent.includes('14%'));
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
 assert.deepEqual(errors,[]);
 dom.window.close();
 console.log(width,lang,'PASS');
}
