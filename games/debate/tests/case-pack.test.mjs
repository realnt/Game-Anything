import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import { loadCases } from './load-cases.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const pack = JSON.parse(read('content/cases.json'));
const kernel = read('tests/fixtures/legacy-debate-kernel.js');
const bilingual = pair => {
  assert.equal(pair.length, 2);
  for (const text of pair) assert.ok(typeof text === 'string' && text.trim());
};
const leaves = (obj, prefix = '') => Object.entries(obj).flatMap(([key, value]) => {
  if (typeof value === 'object' && value) return leaves(value, prefix + key + '.');
  assert.ok(typeof value === 'string' && value.trim());
  return [prefix + key];
}).sort();

test('the bundled cases match the editable bilingual source', () => {
  const window = {};
  loadCases(window);
  assert.deepEqual(JSON.parse(JSON.stringify(window.DEBATE_CASES)), pack);
  assert.equal(pack.schemaVersion, 1);
  assert.deepEqual(leaves(pack.challenge.text.en), leaves(pack.challenge.text['zh-CN']));
});

test('case IDs and authored card references are unique, local and bilingual', () => {
  const topics = new Set(pack.motions.map(m => m.id));
  const ids = new Map();
  assert.equal(topics.size, pack.motions.length);
  for (const [group, cards] of Object.entries(pack.cards)) for (const card of cards) {
    assert.equal(card.type === 'claim' ? 'claims' : card.type, group);
    assert.ok(topics.has(card.topic) && !ids.has(card.id) && card.id);
    bilingual([card.textEn, card.textZh]);
    ids.set(card.id, card);
  }
  assert.ok(topics.has(pack.challenge.topic));
  for (const key of ['tutoringBefore', 'tutoringAfter']) assert.ok(Number.isFinite(pack.challenge.record[key]));
  for (const motion of pack.motions) {
    assert.equal(ids.get(motion.openingClaim)?.topic, motion.id);
    assert.equal(ids.get(motion.openingClaim)?.type, 'claim');
    for (const type of ['claim','evidence','sound','strawman','slippery_slope','ad_hominem']) bilingual(motion.opponent[type]);
    assert.ok(motion.combinations.some(combo => combo.accepted));
    assert.ok(motion.combinations.some(combo => !combo.accepted));
    const seen = new Set();
    for (const combo of motion.combinations) {
      const key = [combo.claim, combo.evidence, combo.reasoning].join('/');
      assert.ok(!seen.has(key));
      seen.add(key);
      for (const type of ['claim','evidence','reasoning']) {
        assert.equal(ids.get(combo[type])?.topic, motion.id);
        assert.equal(ids.get(combo[type])?.type, type);
      }
    }
  }
});

test('declared accepted and rejected combinations match seeded gameplay on every motion', () => {
  const window = {};
  loadCases(window);
  runInNewContext(kernel, { window });
  const game = window.__GA__;
  for (const motion of pack.motions) for (const combo of motion.combinations) {
    game.reset(1);
    if (motion.id !== 1) assert.ok(game.step('select-motion-' + motion.id));
    for (const [kind, group] of [['claim','claims'], ['evidence','evidence'], ['reasoning','reasoning']]) {
      const index = pack.cards[group].findIndex(card => card.id === combo[kind]);
      assert.ok(game.step('play-' + kind + '-' + index), combo[kind]);
    }
    assert.ok(game.step('submit-argument'));
    assert.equal(game.state().lastReview.accepted, combo.accepted, [combo.claim, combo.evidence, combo.reasoning].join('/'));
  }
});

test('the Content Book export includes both languages and reflects a sample case edit', async () => {
  const {renderSnapshot} = await import('../scripts/export-content-book.mjs');
  const sample = structuredClone(pack);
  sample.cards.evidence[0].textEn = 'Sample revision: trial report.';
  sample.cards.evidence[0].textZh = '示例修订：试点报告。';
  const snapshot = renderSnapshot(sample, 'sample-revision');
  assert.match(snapshot, /Source commit: sample-revision/);
  assert.ok(snapshot.includes(sample.cards.evidence[0].textEn));
  assert.ok(snapshot.includes(sample.cards.evidence[0].textZh));
  assert.ok(!snapshot.includes(pack.cards.evidence[0].textEn));
  assert.equal((snapshot.match(/^Motion \d+ \/ 辩题/gm) ?? []).length, pack.motions.length);
  assert.ok(snapshot.includes('End Current Content'));
});

test('a sample content edit reaches the game state in both languages', () => {
  const window = {};
  loadCases(window);
  const evidence = window.DEBATE_CASES.cards.evidence[0];
  evidence.textEn = 'Sample revision: trial report.';
  evidence.textZh = '示例修订：试点报告。';
  runInNewContext(kernel, {window});
  const game = window.__GA__;
  game.reset(1);
  assert.ok(game.step('play-claim-0'));
  assert.ok(game.step('play-evidence-0'));
  assert.equal(game.state().slots.evidence.textEn, evidence.textEn);
  assert.equal(game.state().slots.evidence.textZh, evidence.textZh);
});
