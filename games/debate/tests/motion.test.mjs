import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');
function fresh() {
  const window = {};
  loadCases(window);
  runInNewContext(source, { window });
  const game = window.__GA__;
  game.reset(1);
  return { game, rules: window.GAME_RULES };
}
function act(game, ...ids) {
  for (const id of ids) assert.equal(game.step(id), true, id);
}

test('the round has a bilingual motion and opposing stance before any card', () => {
  const {game, rules} = fresh();
  const initial = game.state();
  assert.equal(initial.motionTopic, 1);
  assert.match(rules.motion(initial.motionTopic).en, /45-minute homework cap/);
  assert.match(rules.motion(initial.motionTopic).against[0], /oppose the trial cap.*science project/);
  assert.match(rules.motion(initial.motionTopic).against[1], /反对/);
  assert.equal(game.step('play-claim-2'), false);
  act(game, 'select-motion-3', 'play-claim-2');
  assert.equal(game.step('select-motion-4'), false);
  assert.equal(game.state().motionTopic, 3);
});

test('precise evidence and reasoning answering the objection earn a rebuttal bonus', () => {
  const {game} = fresh();
  act(game,'play-claim-0','play-evidence-8','play-reasoning-4','submit-argument');
  assert.equal(game.state().lastReview.rebuttalBonus,5);
  assert.equal(game.state().playerScore,43);
  const {game: mismatched} = fresh();
  act(mismatched,'play-claim-0','play-evidence-0','play-reasoning-4','submit-argument');
  assert.equal(mismatched.state().lastReview.rebuttalBonus,0);
  assert.equal(mismatched.state().lastReview.judges[2].reason,'reasoningMismatch');
});

test('history keeps both sides and distinguishes a skipped round', () => {
  const {game,rules} = fresh();
  act(game,'play-claim-0','play-evidence-8','play-reasoning-4','submit-argument','hear-opponent');
  act(game,game.state().currentFallacy.counter);
  const round = game.state().history[0];
  assert.equal(round.round,1);
  assert.equal(round.player.slots.evidence.id,'e9');
  assert.equal(round.player.review.rebuttalBonus,5);
  assert.equal(round.opponent.claim[0],rules.motion(1).against[0]);
  assert.equal(game.step('select-motion-2'),false);
  act(game,'pass','hear-opponent','end-round');
  assert.equal(game.state().history[1].player.passed,true);
  assert.equal(game.state().history[1].opponent.topic,1);
  game.reset(1);
  assert.equal(game.state().history.length,0);
});

test('each motion has three on-topic evidence choices and two on-topic reasoning choices', () => {
  for (let i = 0; i < 4; i++) {
    const {game} = fresh();
    if (i) act(game, 'select-motion-' + (i + 1));
    act(game, 'play-claim-' + i);
    const choices = kind => Array.from(game.legalActions(), a => a.id).filter(id => id.startsWith('play-' + kind + '-')).sort();
    assert.deepEqual(choices('evidence'), [i,i+4,i+8].map(n => 'play-evidence-' + n).sort());
    assert.deepEqual(choices('reasoning'), [i,i+4].map(n => 'play-reasoning-' + n).sort());
    assert.equal(game.step('play-evidence-' + ((i+1)%4)), false);
    assert.equal(game.step('play-reasoning-' + ((i+1)%4)), false);
    act(game, 'clear-slots');
    assert.equal(game.step('select-motion-' + ((i+1)%4+1)), false);
  }
});
