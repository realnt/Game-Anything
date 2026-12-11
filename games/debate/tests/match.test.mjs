import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const kernel = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');

export function newGame(seed = 1) {
  const window = {};
  loadCases(window);
  runInNewContext(kernel, { window });
  const game = window.__GA__;
  game.reset(seed);
  return game;
}

function act(game, ...ids) {
  for (const id of ids) assert.equal(game.step(id), true, id);
}

function draft(game, c = 0, e = c, r = c) {
  act(game, `play-claim-${c}`, `play-evidence-${e}`, `play-reasoning-${r}`);
}

test('draft, clear, and replay cannot earn points or win', () => {
  const game = newGame();
  draft(game);
  act(game, 'clear-slots');
  draft(game);
  const s = game.state();
  assert.equal(s.playerScore, 0);
  assert.equal(s.opponentScore, 25);
  assert.equal(s.validSubmissions, 0);
  assert.equal(game.status(), 'playing');
});

test('incomplete and mismatched CER are not valid submissions', () => {
  const game = newGame();
  act(game, 'play-claim-0', 'submit-argument', 'hear-opponent', 'end-round');
  draft(game, 0, 0, 4);
  act(game, 'submit-argument');
  assert.equal(game.state().validSubmissions, 0);
  assert.equal(game.state().playerScore, 0);
});

test('a valid CER and correct counter each round yield victory after round five', () => {
  const game = newGame();
  for (let round = 1; round <= 5; round++) {
    assert.equal(game.state().round, round);
    draft(game);
    act(game, 'submit-argument');
    assert.equal(game.status(), 'playing');
    act(game, 'hear-opponent', game.state().opponentTurn.counter);
    assert.equal(game.status(), round === 5 ? 'won' : 'playing');
  }
  assert.equal(game.state().validSubmissions, 5);
});

test('passing a draft returns its cards and five passes cannot win', () => {
  const game = newGame();
  draft(game);
  act(game, 'pass','hear-opponent','end-round');
  assert.ok(game.state().hand.some(c => c.id === 'c1'));
  assert.equal(game.state().slots.claim, null);
  for(let i=0; i<4; i++) act(game, 'pass','hear-opponent','end-round');
  assert.equal(game.status(), 'lost');
});
