import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');
function game(seed = 1) {
  const window = {};
  loadCases(window);
  runInNewContext(source,{window});
  const g = window.__GA__;
  g.reset(seed);
  return g;
}
function step(g, ...actions) {
  for (const a of actions) assert.equal(g.step(a),true,a);
}
test('submitted topics receive their own opponent CER and only the opponent turn changes its score', () => {
  for (const [index, topicWord] of [[0,/trial cap/i],[1,/games/i],[2,/start time/i]]) {
    const g=game();
    const initial=g.state().opponentScore;
    assert.equal(g.step('trigger-fallacy'),false);
    if(index) step(g,'select-motion-'+(index+1));
    step(g,'play-claim-'+index,'play-evidence-'+index,'play-reasoning-'+index,'submit-argument');
    const turn=g.state().opponentTurn;
    assert.equal(turn.topic,index+1);
    assert.match(turn.claim[0],topicWord);
    assert.ok(turn.evidence[0].length>20 && turn.textEn.length>20);
    assert.equal(g.state().opponentScore,initial);
    assert.equal(g.step(turn.counter),false);
    step(g,'hear-opponent');
    assert.equal(g.state().opponentScore,initial+turn.points);
    assert.equal(g.step('hear-opponent'),false);
    step(g,turn.counter);
    assert.equal(g.state().opponentScore,initial+turn.points);
  }
});
test('passing has an opponent turn but cannot earn counter points', () => {
  const g=game();
  step(g,'select-motion-2','play-claim-1','pass','hear-opponent');
  assert.equal(g.state().opponentTurn.topic,2);
  assert.equal(g.state().currentFallacy,null);
  assert.equal(g.step('counter_none'),false);
  step(g,'end-round');
  assert.equal(g.state().playerScore,0);
});
