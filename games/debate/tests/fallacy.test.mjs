import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const kernel = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');

function openFallacy(seed) {
  const window = {};
  loadCases(window);
  runInNewContext(kernel, { window });
  const game = window.__GA__;
  game.reset(seed);
  for (const action of ['play-claim-0', 'play-evidence-0', 'play-reasoning-0', 'submit-argument', 'hear-opponent']) {
    assert.equal(game.step(action), true, action);
  }
  return game;
}

for (const [seed, fallacy, answer] of [
  [1, 'slippery_slope', 'counter_slippery'],
  [2, 'ad_hominem', 'counter_ad_hominem'],
  [3, 'strawman', 'counter_strawman'],
]) {
  test(`the named ${fallacy} counter is scored as correct`, () => {
    const game = openFallacy(seed);
    const before = game.state();
    assert.equal(before.currentFallacy.fallacyType, fallacy);
    assert.ok(game.actionTags(answer).includes('K2:follow'));
    assert.equal(game.step(answer), true);
    const after = game.state();
    assert.equal(after.playerScore, before.playerScore + 15);
    assert.equal(after.fallacyNeutralized, true);
  });
}

test('an incorrect named counter is still penalized', () => {
  const game = openFallacy(1);
  const before = game.state();
  const answer = 'counter_strawman';
  assert.ok(game.actionTags(answer).includes('K2:violate'));
  assert.equal(game.step(answer), true);
  const after = game.state();
  assert.ok(after.playerScore < before.playerScore);
  assert.equal(after.opponentScore, before.opponentScore);
  assert.equal(after.fallacyNeutralized, false);
});

test('generic counter is unavailable and each fallacy appears before one repeats', () => {
  const game = openFallacy(1);
  const seen = new Set();
  for (let round = 1; round <= 3; round++) {
    const fallacy = game.state().currentFallacy;
    assert.equal(seen.has(fallacy.fallacyType), false);
    seen.add(fallacy.fallacyType);
    assert.equal(game.step('counter-fallacy'), false);
    assert.equal(game.step(fallacy.counter), true);
    if (round < 3) {
      for (const id of ['play-claim-0','play-evidence-0','play-reasoning-0','submit-argument','hear-opponent']) {
        assert.equal(game.step(id),true,id);
      }
    }
  }
  assert.equal(seen.size,3);
});
