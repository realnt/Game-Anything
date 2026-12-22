import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const p = JSON.parse(readFileSync(new URL('./fixtures/missing-lunch-case.json', import.meta.url)));
const byId = new Map(p.records.map(r => [r.id, r]));
const unique = ids => assert.equal(new Set(ids).size, ids.length);
const pair = obj => {
  assert.deepEqual(Object.keys(obj).sort(), ['en', 'zh']);
  assert.match(obj.zh, /[\u4e00-\u9fff]/);
  assert.match(obj.en, /[a-z]/i);
};
const refs = ids => {
  assert.ok(ids.length);
  unique(ids);
  for (const id of ids) assert.ok(byId.has(id), 'unknown exhibit: ' + id);
};
test('AP-01 bilingual record identity: shared case; no attendance-to-survey alias', () => {
  assert.equal(p.caseId, 'case_half_hour_morning');
  unique(p.records.map(r => r.id));
  assert.deepEqual(p.compatibility.newEvidenceIds, ['ev_lunch_arrival_survey', 'ev_lunch_student_account']);
  refs(p.compatibility.newEvidenceIds);
  assert.deepEqual(p.compatibility.retiredEvidenceIds, ['ev_signup_sheet', 'ev_week1_notice']);
  for (const retired of p.compatibility.retiredEvidenceIds) assert.ok(!byId.has(retired));
  for (const r of p.records) { pair(r.source); pair(r.text); }
  pair(p.title); pair(p.role);
  assert.deepEqual(p.opening.map(s => s.speaker), ['lin', 'chen']);
  p.opening.forEach(s => pair(s.text));
  for (const lang of ['zh','en']) {
    const schedule = byId.get('ev_schedule_notice').text[lang];
    for (const time of ['07:30','08:00','16:30']) assert.ok(schedule.includes(time));
    assert.match(schedule, /60\s*→\s*30/);
    assert.match(byId.get('ev_score_table').text[lang], /72\s*→\s*80.*72\s*→\s*74/);
  }
});
// Contract only: exercising a migrated browser save belongs to the playable #102 change.
test('legacy book-only wins need a separate runtime test before the new case ships', () => {
  const gate = p.compatibility.runtimeGateA7;
  assert.equal(gate.state, 'requires_runtime_test');
  assert.equal(gate.legacyWin, p.caseId + '/stage_3_signup');
  for (const scenario of ['existingSnapshot','bookOnly','newRun']) assert.ok(gate[scenario]);
});

test('each hearing has positive and negative probes from exhibits available at that stage', () => {
  assert.deepEqual(p.hearings.map(h => h.stage), [1,2,3,4]);
  const when = {on_file: 1, press_in_stage_2: 2, filed_in_stage_3: 3, press_in_stage_4: 4};
  for (const h of p.hearings) {
    pair(h.action); pair(h.revision);
    assert.deepEqual(new Set(h.probes.map(t => t.result)), new Set(['supported','unsupported']));
    for (const t of h.probes) {
      refs(t.records); pair(t.statement);
      for (const id of t.records) assert.ok(when[byId.get(id).access] <= h.stage);
      if (t.result === 'supported') assert.equal(t.feedback, null);
      else pair(t.feedback);
    }
  }
  assert.equal(p.hearings[1].probes.filter(t => t.result === 'unsupported').length, 3);
  assert.equal(p.hearings[2].probes.filter(t => t.result === 'unsupported').length, 2);
});
test('every policy choice needs a CER, with isolated wrong-evidence and overclaim contrasts', () => {
  assert.equal(p.verdictRule.defaultStance, null);
  assert.deepEqual(p.verdictRule.required, ['claim','evidence','reason']);
  assert.equal(p.verdictRule.stanceOnly.outcome, 'incomplete');
  assert.equal(p.verdictRule.stanceOnly.awardsCompletion, false);
  pair(p.verdictRule.stanceOnly.feedback); pair(p.verdictRule.retry);
  assert.deepEqual(p.verdicts.map(v => v.stance).sort(), ['conditional','controlled_pilot','oppose_now']);
  for (const v of p.verdicts) {
    pair(v.claim);
    assert.deepEqual(v.samples.map(x => x.result), ['supported','irrelevant','overreach']);
    const [yes, unrelated, excessive] = v.samples;
    for (const x of v.samples) { refs(x.records); pair(x.reason); pair(x.reply); }
    // Same claim and reasoning; change only the cited evidence.
    assert.deepEqual(unrelated.reason, yes.reason);
    assert.ok(unrelated.records.every(id => !yes.records.includes(id)));
    // Same claim and evidence; change only the inference.
    assert.deepEqual(excessive.records, yes.records);
    for (const lang of ['zh','en']) assert.notEqual(excessive.reason[lang], yes.reason[lang]);
  }
  for (const lang of ['zh','en']) unique(p.verdicts.map(v => v.samples[0].reply[lang]));
});

// Grade the actual campaign code, not an assertion about the design fixture.
import { runInNewContext } from 'node:vm';
const source = readFileSync(new URL('../standalone/Debate-Arena-v2.8.html', import.meta.url),'utf8');
const live = JSON.parse(source.match(/<script id="builtin-cases-json"[^>]*>([\s\S]*?)<\/script>/)[1])[0];
const policy = live.policyHearing;
const assess = runInNewContext('('+source.match(/function assessPolicy\(p,d\)[\s\S]*?\n\}/)[0]+')');
test('playable records, branching responses and graded policy evidence match the reviewed bilingual examples',()=>{
  assert.deepEqual(live.title,p.title); assert.deepEqual(live.premise,p.role);
  assert.deepEqual(policy.opening,p.opening);
  for(const record of live.evidence){ assert.deepEqual(record.desc,byId.get(record.id).text); assert.deepEqual(record.title,byId.get(record.id).source); }
  assert.equal(live.evidence.length,byId.size);
  for(const item of p.verdicts){
    const stance=policy.claims.find(c=>JSON.stringify(c.text)===JSON.stringify(item.claim)).id;
    for(const v of item.samples){
      const reason=policy.reasons.find(r=>JSON.stringify(r.text)===JSON.stringify(v.reason)).id;
      const error=assess({stance,records:v.records,reason},policy);
      if(v.result==='supported'){
        assert.equal(error,null);
        assert.deepEqual(policy.claims.find(c=>c.id===stance).outcome,v.reply);
      }else {assert.deepEqual(error,v.reply);}
    }
  }
});
test('survey evidence supports a pause, not a controlled trial; alternative comparative reasoning transfers across two policies',()=>{
  const survey=['ev_lunch_arrival_survey'];
  assert.ok(assess({stance:'controlled_pilot',records:survey,reason:'ask-before-extending'},policy),
    'A preference survey is not a reason for holding tutoring constant and comparing timetables.');
  assert.equal(assess({stance:'oppose_now',records:survey,reason:'ask-before-extending'},policy),null);
  for(const stance of ['oppose_now','controlled_pilot']){
    for(const records of [['ev_score_table','ev_tutoring_schedule'],['ev_schedule_notice','ev_tutoring_schedule','ev_score_table']]){
      assert.equal(assess({stance,records,reason:'compare-like-groups'},policy),null);
      assert.ok(assess({stance,records:[...records,'ev_lunch_student_account'],reason:'compare-like-groups'},policy));
    }
  }
  assert.ok(assess({stance:'controlled_pilot',reason:'no-effect',records:['ev_score_table']},policy));
  assert.ok(assess({stance:'oppose_now',reason:'silent-rejection',records:survey},policy));
});
