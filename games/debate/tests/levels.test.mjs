import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';

const read = f => readFileSync(new URL('../'+f,import.meta.url),'utf8');
const manifest = JSON.parse(read('ga.json'));
const authored = JSON.parse(read('content/homework-levels.json'));
const fresh = () => {
  const window = {};
  for (const path of ['game/ga-kernel.js','game/rules.js']) runInNewContext(read(path),{window});
  return window;
};
const walk = (g,...ids) => ids.forEach(id=>assert.ok(g.step(id),id));
const passed = (...ids) => ids.flatMap(id => ['choose-'+id,'check','advance']);

test('generated case pack is in sync, bilingual and uses declared actions', () => {
  const {DEBATE_LEVELS} = fresh();
  assert.deepEqual(JSON.parse(JSON.stringify(DEBATE_LEVELS)),authored);
  assert.deepEqual(Object.keys(authored.base.en),Object.keys(authored.base['zh-CN']));
  for (const [locale,texts] of Object.entries(authored.base))
    for (const [key,text] of Object.entries(texts)) assert.ok(text.trim(),locale+' '+key);
  const pair = values => assert.ok(values.length===2 && values.every(v=>typeof v==='string' && v.trim()));
  for (const l of authored.levels) {
    pair(l.title);
    if(l.opponent) pair(l.opponent);
    for (const step of l.steps) if (step.press) {
      assert.ok(Object.hasOwn(manifest.env.actionSpace,'press'));
      for (const key of ['prompt','recordLabel','record','revised']) pair(step.press[key]);
    }
    for (const s of l.steps) {
      pair(s.question);
      assert.equal(s.choices.filter(c=>c.id===s.answer).length,1);
      assert.equal(new Set(s.choices.map(c=>c.id)).size,3);
      for(const c of s.choices) {
        for(const k of ['label','text','feedback']) pair(c[k]);
        assert.ok(Object.hasOwn(manifest.env.actionSpace,'choose-'+c.id));
      }
    }
  }
});

test('a wrong choice cannot skip a level; the right answer unlocks the next level', () => {
  const {__GA__:g}=fresh();
  assert.equal(g.step('advance'),false);
  assert.equal(g.step('check'),false);
  walk(g,'choose-fatigue-survey','check');
  assert.equal(g.state().review,'wrong');
  assert.equal(g.step('advance'),false);
  assert.equal(g.progress(),0);
  walk(g,'retry',...passed('cap-trial'));
  assert.equal(g.phase(),'project-evidence');
  assert.equal(g.progress(),1/3);
});

test('first-level evidence does not answer Chen Rui; reasoning may not overgeneralize', () => {
  const {__GA__:g}=fresh();
  walk(g,...passed('cap-trial'),'choose-cap-trial','check');
  assert.equal(g.state().review,'wrong');
  walk(g,'retry',...passed('project-log'),'choose-all-projects','check');
  assert.equal(g.phase(),'project-reasoning');
  assert.equal(g.progress(),1/3);
  assert.equal(g.state().review,'wrong');
  assert.equal(g.state().selectedEvidence,'project-log');
  walk(g,'retry',...passed('no-rebuild'));
  assert.equal(g.phase(),'storage-rule');
  walk(g,'press',...passed('classroom-notice'));
  assert.equal(g.phase(),'case-complete');
  assert.equal(g.status(),'won');
  assert.equal(g.progress(),1);
  assert.equal(g.legalActions().length,0);
  g.reset(1);
  assert.equal(g.progress(),0);
  assert.equal(g.state().selectedEvidence,null);
});

test('snapshots restore a legal case without revealing answers in observations', () => {
  const {__GA__:g,GAME_RULES:r}=fresh();
  walk(g,'choose-cap-trial');
  const checkpoint=g.snapshot();
  walk(g,'check','advance');
  g.restore(checkpoint);
  assert.equal(g.phase(),'trial-evidence');
  assert.equal(g.state().choice,'cap-trial');
  assert.ok(r.env.observe(g.state()).choices.every(c=>!('answer' in c)&&!('feedback' in c)));
});

test('the revision-pinned editorial export identifies the live levels, choices and feedback', async () => {
  const { renderLevelSnapshot } = await import('../scripts/export-content-book.mjs');
  const text = renderLevelSnapshot(authored, 'revision-id');
  assert.match(text, /Source commit: revision-id/);
  assert.match(text, /Corrected statement/);
  assert.match(text, /Level 3 \/ 第 3 关/);
  assert.match(text, /Level 2 \/ 第 2 关/);
  assert.match(text, /\[Accepted\] project-log/);
  assert.match(text, /没有比较限时前后的工作速度/);
  assert.doesNotMatch(text, /Motion 9/);
});

test('press reveals the record, and only supporting evidence adds a lasting correction', () => {
  const {__GA__:g,GAME_RULES:r}=fresh();
  walk(g,...passed('cap-trial','project-log','no-rebuild'));
  assert.equal(g.phase(),'storage-rule');
  assert.deepEqual(JSON.parse(JSON.stringify(g.legalActions())),[{id:'press'}]);
  assert.equal(r.env.observe(g.state()).choices.length,0);
  assert.equal(r.env.observe(g.state()).record,'');
  assert.equal(g.step('choose-classroom-notice'),false);
  assert.equal(g.step('advance'),false);
  const before = g.snapshot();
  walk(g,'press');
  assert.match(r.env.observe(g.state()).record,/permission/);
  assert.equal(g.step('press'),false);
  walk(g,'choose-project-log','check');
  assert.equal(g.state().corrections.length,0);
  assert.equal(g.step('advance'),false);
  walk(g,'retry');
  assert.match(r.env.observe(g.state()).record,/permission/);
  walk(g,'choose-classroom-notice','check');
  assert.equal(g.state().corrections.length,1);
  assert.equal(g.step('check'),false);
  walk(g,'advance');
  assert.equal(g.status(),'won');
  assert.deepEqual(JSON.parse(JSON.stringify(g.state().corrections)),[
    {level:'check-the-rule',step:'storage-rule',evidence:'classroom-notice'}
  ]);
  g.restore(before);
  assert.equal(r.env.observe(g.state()).record,'');
  assert.equal(g.state().corrections.length,0);
  walk(g,'press','choose-classroom-notice','check','advance');
  g.reset(1);
  assert.equal(g.state().corrections.length,0);
});
