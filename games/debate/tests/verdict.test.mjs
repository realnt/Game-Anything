import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const window = {};
loadCases(window);
runInNewContext(readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8'), { window });
const rules = window.GAME_RULES;
const end = (score, opponent, target = 160, validSubmissions = 1) => ({
  playerScore: score, opponentScore: opponent, targetScore: target, validSubmissions, round: 6, maxRounds: 5
});

test('a lead below target is a loss with a shortfall, not an opponent lead', () => {
  const s = end(159,109);
  const r = rules.result(s);
  assert.equal(rules.status(s),'lost');
  assert.equal(r.comparison,'led');
  assert.equal(r.shortfall,1);
  assert.equal(r.target,160);
});

test('the actual match target, a tie, and a trailing score are reported', () => {
  const tied = rules.result(end(180,180,100));
  assert.equal(tied.won,false);
  assert.equal(tied.shortfall,0);
  assert.equal(tied.target,100);
  assert.equal(tied.comparison,'tied');
  assert.equal(rules.result(end(160,165)).comparison,'trailed');
});

test('a verdict waits for the last round and still needs a valid CER', () => {
  assert.equal(rules.result({ ...end(200,100), round:5 }),null);
  assert.equal(rules.result(end(200,100)).won,true);
  assert.equal(rules.result(end(200,100,160,0)).hasValidCER,false);
  assert.equal(rules.result(end(200,100,160,0)).won,false);
});
