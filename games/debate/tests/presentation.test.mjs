import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../standalone/Debate-Arena-v2.8.html',import.meta.url),'utf8');
const cases=JSON.parse(html.match(/id="builtin-cases-json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const code=html.slice(html.indexOf('function presentationSize('), html.indexOf('let presentationBackClose'));
function rules(lang) {
 const context=vm.createContext({ui:(zh,en)=>lang==='en'?en:zh});
 vm.runInContext(code,context);
 return context;
}
for(const lang of ['zh','en']) test('presentation uses the stage and record, not the answer: '+lang,()=>{
 const {presentationSize,presentationFields}=rules(lang);
 const expected={case_half_hour_morning:{stage_1_scope:1,stage_2_scores:1},case_phantom_surge:{ps_s4:2},case_four_day:{fd_s3:2}};
 for(const c of cases) for(const st of c.stages){
  const size=expected[c.id]?.[st.id]??0;
  assert.equal(presentationSize(c,st),size);
  assert.equal(presentationSize(c,{...st,requiredEvidenceId:'not-the-answer'}),size);
  if(!size)continue;
  for(const e of c.evidence){
   if(size===1 && !['ev_score_table','ev_schedule_notice','ev_tutoring_schedule'].includes(e.id))continue;
   const rows=presentationFields(e.id);
   assert.equal(rows.length,size+1,e.id);
   assert.equal(new Set(rows).size,rows.length,e.id);
   assert.ok(rows.every(line=>typeof line==='string'&&line.trim()),e.id);
  }
 }
});

for(const lang of ['zh','en']) test('sensor citations keep the midday denominator: '+lang,()=>{
 const [,verified,unchecked]=rules(lang).presentationFields('ev_sensors');
 assert.match(verified,lang==='en'?/74% of midday vehicles/:/午间车辆中 74%/);
 assert.match(unchecked,lang==='en'?/remaining midday vehicles/:/其余午间车辆/);
});
