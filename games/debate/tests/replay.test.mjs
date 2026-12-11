import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');
function game(seed) {
  const window = {};
  loadCases(window);
  runInNewContext(source, { window });
  window.__GA__.reset(seed);
  return window.__GA__;
}
function step(g,...ids) { for (const id of ids) assert.equal(g.step(id),true,id); }
function submit(g,index,evidence=index) {
  if (g.state().motionTopic !== index + 1) step(g,'select-motion-'+(index+1));
  step(g,'play-claim-'+index,'play-evidence-'+evidence,'play-reasoning-'+index,'submit-argument');
}

test('every topic can be submitted again in each of the five rounds', () => {
  for(let index=0;index<4;index++) {
    const g=game(1);
    for(let round=1;round<=5;round++) {
      submit(g,index);
      assert.equal(g.state().lastReview.accepted,true);
      assert.equal(g.state().opponentTurn.topic,index+1);
      step(g,'hear-opponent',g.state().opponentTurn.counter);
      if (g.state().evidenceChallenge) step(g, 'challenge-skip');
    }
    assert.equal(g.state().validSubmissions,5);
    assert.equal(g.status(),'won');
  }
});

test('each motion keeps a weak but relevant evidence choice', () => {
  for(let index=0;index<4;index++) {
    const g=game(1);
    submit(g,index,index+4);
    const r=g.state().lastReview;
    assert.equal(r.judges[1].reason,index===0?'evidenceCapNotTested':'evidenceWeak');
    assert.equal(r.points,0);
    assert.equal(g.state().opponentTurn.canCounter,false);
  }
});

test('seeds replay deterministically and can vary hands and fallacy openings', () => {
  const opening=g=>g.state().hand.filter(c=>c.type==='claim').map(c=>c.id).join(',');
  assert.equal(opening(game(51)),opening(game(51)));
  const order = new Set(), fallacy = new Set();
  for (const seed of [1,2,3,51,52,53]) {
    const g=game(seed);
    order.add(opening(g));
    submit(g,0);
    fallacy.add(g.state().opponentTurn.fallacyType);
  }
  assert.ok(order.size > 1);
  assert.equal(fallacy.size,3);
});
