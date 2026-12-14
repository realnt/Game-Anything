// Run with Node. Exercise the actual offline activity functions without a browser.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const html = fs.readFileSync(path.join(__dirname,'../standalone/Debate-Arena-v2.8.html'),'utf8');
const source = html.slice(html.indexOf('// Bilingual activities.'),html.indexOf('function renderHub()'));
const cases = JSON.parse(html.split('id="builtin-cases-json"')[1].split('>')[1].split('</script')[0]);
const rota = cases.find(c=>c.id==='case_four_day').evidence.find(e=>e.id==='ev_stagger');
assert.match(rota.desc.zh,/周一至周四.*周四至周日/);
assert.match(rota.desc.en,/Mon–Thu.*Thu–Sun/);
const calendar=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const ranges=[...rota.desc.en.matchAll(/([A-Z][a-z]{2})–([A-Z][a-z]{2})/g)].map(m=>calendar.slice(calendar.indexOf(m[1]),calendar.indexOf(m[2])+1));
assert.deepEqual(ranges.map(r=>r.length),[4,4]);
assert.deepEqual([...new Set(ranges.flat())],calendar);
for(const lang of ['zh','en']){
 const ui=(z,e)=>lang==='zh'?z:e;
 const t=x=>x[lang];
 const localStorage={getItem:()=>null,setItem:()=>{}};
 const shuffle=x=>x.slice().reverse();
 const earn=()=>{};
 const api=Function('lang','ui','t','localStorage','shuffle','earn','BUILTIN_CASES','plainFlaws','clubT',
  source+';return {kits,buildRound,files,runRound,dailyBank,dealDaily,daily,rushDeal,rush,finishRush}')(
  lang,ui,t,localStorage,shuffle,earn,cases,Object.fromEntries(['strawman','slippery_slope','ad_hominem','false_dilemma','hasty_generalization','correlation_causation','appeal_tradition','appeal_emotion'].map(x=>[x,x])),x=>x);
 const {kits,files,dailyBank}=api;
 assert.equal(kits.length,4);
 for(const [i,[goal,starts,ends]] of kits.entries()){
  assert.equal(starts.length,2);
  assert.equal(ends.length,4);
  assert.deepEqual(ends.map(e=>e[1]),[goal,goal,['ad_hominem','false_dilemma','correlation_causation','appeal_tradition'][i],'ok']);
  for(let s=0;s<2;s++)for(let e=0;e<4;e++){
   const a={i,picks:[],score:0};
   api.buildRound(a);a.act(String(s));api.buildRound(a);a.act(String(e));
   const html=api.buildRound(a);
   assert.equal(a.score,Number(e<2));
   assert(html.includes(ends[e][2].split('|')[lang==='zh'?0:1]));
   assert(html.includes(ends[3][0].split('|')[lang==='zh'?0:1]));
   const rush={pool:[8*i+4*s+e],until:Date.now()+60000,score:0,streak:0,log:[]};
   api.rushDeal(rush);
   assert.equal(new Set(rush.buttons).size,5);
   assert(rush.buttons.includes(ends[e][1]));
   api.rush(rush);rush.act(ends[e][1]);assert.equal(rush.score,1);
   const miss=rush.buttons.find(x=>x!==rush.question[1][1]);
   api.rush(rush);rush.act(miss);assert.equal(rush.streak,0);
   api.finishRush(rush);
   assert(api.rush(rush).includes(rush.log[1].row[2].split('|')[lang==='zh'?0:1]));
  }
 }
 assert.equal(files.length,6);
 for(const [index,f] of files.entries()){
  assert.deepEqual(f[4].map(v=>v[1]),[1,0,2]);
  for(const v of f[4]){
   const dual=index>=4;
   const i=dual?3:0;
   const run=[];run[i]={f,v,order:[2,0,1],group:'测试|Test'};
   let wins=0;
   for(const pins of dual?[[0,1],[0,2],[1,2]]:[[1],[2]])for(let k=0;k<3;k++){
    const a={i,run,shields:3,picks:pins,log:[]};
    api.runRound(a);a.act(String(k));
    wins+=Number(a.result);
    assert.equal(a.shields,a.result?3:2);
    assert(api.runRound(a).includes(v[2].split('|')[lang==='zh'?0:1]));
   }
   assert.equal(wins,1);
  }
 }
 assert.equal(new Set(dailyBank.map(x=>x[0])).size,30);
 const seen=new Set();
 for(let d=0;d<30;d++){
  const a={};api.dealDaily(a,-d);seen.add(a.topic);
  for(let e=0;e<3;e++)for(let r=0;r<3;r++){
   a.practice=true;a.result=null;a.picks=[e,r];api.daily(a);a.act('submit');
   assert.equal(a.result,[[3,1,1],[1,0,0],[0,0,0]][e][r]);
   assert(!api.daily(a).includes('undefined'));
  }
 }
 assert.equal(seen.size,30);
 console.log(lang,'32 builds and Rush prompts, 18 hearing variants, 270 daily responses, weekend rota PASS');
}
