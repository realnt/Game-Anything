import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('game/ga-kernel.js', root), 'utf8');
const actions = JSON.parse(readFileSync(new URL('ga.json', root), 'utf8')).env.actionSpace;

test('five new motion decks each play a complete separate match with their own opponent', () => {
  const window = {};
  loadCases(window);
  runInNewContext(source, {window});
  const g = window.__GA__;
  const rules = window.GAME_RULES;
  assert.equal(rules.motionIds().length,9);
  for (const topic of rules.motionIds().slice(4)) {
    const i = topic - 5;
    const play = (...ids) => ids.forEach(id => assert.equal(g.step(id), true, id));
    g.reset(topic);
    play('select-motion-'+topic);
    for (let round=1;round<=5;round++) {
      play('play-claim-'+(topic-1));
      assert.equal(g.legalActions().filter(({id})=>id.startsWith('play-evidence-')).length,3);
      assert.equal(g.legalActions().filter(({id})=>id.startsWith('play-reasoning-')).length,2);
      assert.ok(g.legalActions().every(({id})=>Object.hasOwn(actions,id)));
      // Direct response, a strong rebuttal, and weak (on-topic) evidence.
      const weak = round===3, rebuttal = round===2;
      play('play-evidence-'+(12+i*3+(weak?1:rebuttal?2:0)),
        'play-reasoning-'+(8+i*2+(rebuttal?1:0)), 'submit-argument');
      const s = g.state();
      assert.equal(s.lastReview.accepted,!weak);
      assert.equal(s.lastReview.rebuttalBonus,rebuttal?5:0);
      assert.equal(s.opponentTurn.topic,topic);
      assert.deepEqual(Array.from(s.opponentTurn.claim),Array.from(rules.motion(topic).against));
      play('hear-opponent',weak?'end-round':s.opponentTurn.counter);
    }
    assert.equal(g.status(),'won');
    assert.equal(g.state().history.length,5);
    assert.ok(g.state().history.every(entry=>entry.topic===topic));
  }
});
