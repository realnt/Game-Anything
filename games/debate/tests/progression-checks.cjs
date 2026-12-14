// npm install jsdom. Instrument a disposable copy. No test API ships with the game.
const {JSDOM,VirtualConsole}=require("jsdom");
const assert=require('node:assert/strict');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../standalone/Debate-Arena-v2.8.html'),'utf8');
const end=source.lastIndexOf('})();');
const code=source.slice(0,end)+`
window.test={journal,book,files,defences,lessons,skillOrder,BUILTIN_CASES,chain,choices,flipMore,runRound,
 bridge,available,archiveRow,saveRuling,initReplay,launchLab,coachRush,guided,progress,tally,L,flawLabel,runSelfTests,
 getLab:()=>lab};
`+source.slice(end);
function load(lang,save={}){
 const errors=[],vc=new VirtualConsole();
 vc.on("jsdomError",e=>errors.push(e.message));
 const dom=new JSDOM(code,{url:'https://offline.invalid/?tools=1',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.localStorage.debate28_lang=lang;
  Object.assign(w.localStorage,save)
 }});
 assert.deepEqual(errors,[]);
 return dom.window
}
for(const lang of ['en','zh']){
 const w=load(lang),api=w.test;
 assert(api.runSelfTests().every(t=>t.pass));
 const {book,journal,lessons,files,skillOrder,chain,L,BUILTIN_CASES:cases}=api;
 assert.equal(new Set(lessons.map(k=>k[0])).size,8);
 let guesses=0,seed=93;
 for(const [i,j] of skillOrder.entries()){
  const k=lessons[j],id=k[0],buttons=api.choices(id);
  assert.equal(new Set(buttons).size,5);
  assert(buttons.includes('ok')&&buttons.includes(id)&&buttons.includes(k[2][2][1]));
  for(let n=0;n<10000;n++){
   seed=seed*16807%2147483647;
   guesses+=Number(buttons[Math.floor(seed/2147483647*5)]===id)
  }
  for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(a!==b)for(let pick=0;pick<3;pick++){
   const r={picks:[],score:0,i};
   for(const key of [a,b,pick]){chain(r);r.act(String(key))}
   const html=chain(r);
   assert(html.includes(L(k[2][3][0]))&&!html.includes('undefined'));
   assert.equal(r.score,Number((a<2&&b===3&&pick===1)||(a===3&&b<2&&pick===2)));
  }
  assert(journal.first[id].fix[lang]);
  const first=JSON.stringify(journal.first[id]);
  api.coachRush({},k[1][0],k[2][0],true);
  assert.equal(JSON.stringify(journal.first[id]),first);
  for(let n=0;n<4;n++){
   const q={lesson:j,line:n,choices:buttons,begun:true,family:4};
   api.guided(q);q.act(k[2][n][1]);assert(api.guided(q).includes('✓'))
  }
 }
 assert(Math.abs(guesses/80000-.2)<.01);
 for(let m=0;m<2;m++)for(let n=0;n<2;n++)for(let choice=0;choice<3;choice++){
  const a={picks:[],order:[0,1]};
  for(const x of [m,n,choice]){api.bridge(a);a.act(String(x))}
  const html=api.bridge(a);
  assert.equal(html.includes('✓'),choice===(m?1:n?2:0));
  assert(html.includes(lang==='zh'?'修正':'Repair'))
 }
 for(const f of files){
  const visits=new Set();
  for(let n=0;n<3;n++){
   const a={file:f[0]};api.initReplay(a);visits.add(a.run[0].v[1]);
  }
  assert.equal(visits.size,3);
  for(const v of f[4])for(const slot of [0,1])for(const dual of [false,true]){
   let wins=0;
   for(const selected of [0,1])for(const picks of dual?[[0,1],[0,2],[1,2]]:[[1],[2]])for(let key=0;key<3;key++){
    const a={run:[{f,v,slot,order:[0,1,2],group:'组|Group'}],i:0,picks,selected,single:dual,shields:3,log:[]};
    api.runRound(a);a.act(String(key));
    assert.equal(a.result,slot===selected&&picks.includes(1)&&(!dual||picks.includes(0))&&key===v[1]);
    wins+=Number(a.result)
   }
   assert.equal(wins,1)
  }
 }
 assert.equal(api.available().length,0);
 for(let i=0;i<7;i++){
  if(i===6)w.localStorage.debate28_path_2='1';else journal.flags[cases[i].id]=true;
  assert.deepEqual(Array.from(api.available()),[i]);
  for(let j=0;j<3;j++)for(const [draft,decision,score] of [[0,'defend',3],[1,'0',2],[2,'0',2],[1,'defend',0],[2,'defend',0],[2,'1',0]]){
   const a={file:i,i:j,score:0,order:[0,1,2]};
   for(const key of [String(draft),decision]){assert(!api.flipMore(a).includes('undefined'));a.act(key)}
   assert.equal(a.score,score);assert(!api.flipMore(a).includes('undefined'))
  }
  if(i===6)w.localStorage.removeItem('debate28_path_2');else delete journal.flags[cases[i].id]
 }
 w.close();
 const keys=['retired/removed',cases[1].id+'/sl_s2',cases[0].id+'/stage_2_scores'];
 const v=load(lang,{debate29_book:JSON.stringify({v:1,wins:keys,stamps:['retired/fair'],built:[]})});
 const entry=v.test.journal.first.correlation_causation;
 assert.equal(entry.title[lang],cases[1].title[lang]);
 const saved=v.localStorage.debate293_journal;v.close();
 const updated=load(lang,{debate293_journal:saved});
 updated.test.BUILTIN_CASES[1].stages[1].recordDiff.original[lang]='edited';
 assert.equal(JSON.stringify(updated.test.journal.first.correlation_causation),JSON.stringify(entry));
 updated.close();
 console.log(lang,'PASS · 288 builds, 72 replay configurations, 126 defences, migration, guided answers, random hits',guesses,'/80000')
}
