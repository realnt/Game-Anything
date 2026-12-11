import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');
function start() {
  const window = {};
  loadCases(window);
  runInNewContext(source, { window });
  const g = window.__GA__;
  g.reset(1);
  finishBaseRound(g);
  return g;
}
function step(g, ...ids) {
  for (const id of ids) assert.equal(g.step(id), true, id);
}
function finishBaseRound(g) {
  if (g.state().motionTopic !== 3) step(g, 'select-motion-3');
  step(g, 'play-claim-2', 'play-evidence-2', 'play-reasoning-2', 'submit-argument', 'hear-opponent');
  step(g, g.state().opponentTurn.counter);
}
const better = 'challenge-record-caution';
const submit = 'challenge-submit';

test('the record is only unlocked by questioning the score claim', () => {
  const g = start();
  const before = g.state().playerScore;
  assert.equal(g.step(better), false);
  assert.equal(g.step(submit), false);
  step(g, 'challenge-question-bus');
  assert.equal(g.state().evidenceChallenge.record, null);
  assert.equal(g.step(better), false);
  assert.equal(g.step(submit), false);
  step(g, 'challenge-question-scores');
  assert.equal(g.state().playerScore, before);
  assert.equal(g.step(submit), false);
  step(g, better, submit);
  assert.equal(g.state().evidenceChallenge.result, 'accepted');
  assert.equal(g.state().playerScore, before + 5);
  assert.equal(g.step(submit), false);
  step(g, 'challenge-continue');
  const history = g.state().history[0];
  assert.equal(history.player.slots.evidence.id, 'e3');
  assert.equal(history.challenge.record.tutoringAfter, 2);
  assert.deepEqual(Array.from(history.challenge.attempts), [better]);
  finishBaseRound(g);
  assert.equal(g.state().round, 3);
  assert.equal(g.state().evidenceChallenge, null);
});

test('one retry is available and neither unsupported causal claim earns credit', () => {
  const g = start();
  const before = g.state().playerScore;
  step(g, 'challenge-question-scores', 'challenge-start-proof', submit);
  assert.equal(g.state().evidenceChallenge.result, null);
  assert.equal(g.state().evidenceChallenge.choice, null);
  assert.equal(g.state().evidenceChallenge.record.tutoringAfter, 2);
  assert.equal(g.state().playerScore, before);
  step(g, 'challenge-tutoring-proof', submit);
  assert.equal(g.state().evidenceChallenge.result, 'rejected');
  assert.equal(g.state().playerScore, before);
  assert.equal(g.step(better), false);
  step(g, 'challenge-continue');
});

test('the same reasoning card fails when the tutoring increase is removed or changed', () => {
  const g = start();
  step(g, 'challenge-question-scores');
  const canonical = g.snapshot();
  for (const record of [{}, { tutoringBefore: 0, tutoringAfter: 0 }, { tutoringBefore: 2, tutoringAfter: 0 }]) {
    g.restore({ ...canonical, evidenceChallenge: { ...canonical.evidenceChallenge, record } });
    step(g, better, submit);
    assert.equal(g.state().evidenceChallenge.result, null);
    assert.equal(g.state().playerScore, canonical.playerScore);
  }
  g.restore(canonical);
  step(g, better, submit);
  assert.equal(g.state().evidenceChallenge.result, 'accepted');
});

test('skipping the challenge leaves the base round score and later rounds intact', () => {
  const g = start();
  const before = g.state().playerScore;
  step(g, 'challenge-skip');
  assert.equal(g.state().round, 2);
  assert.equal(g.state().playerScore, before);
  finishBaseRound(g);
  assert.equal(g.state().round, 3);
});
