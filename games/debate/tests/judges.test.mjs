import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const source = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');
function review(...actions) {
  const window = {};
  loadCases(window);
  runInNewContext(source,{window});
  const g = window.__GA__;
  g.reset(1);
  const topic = Number(actions[0].split('-').at(-1)) + 1;
  if (topic !== 1) assert.ok(g.step('select-motion-' + topic));
  for(const id of [...actions,'submit-argument']) assert.ok(g.step(id),id);
  return g.state();
}

test('the judges score three distinct dimensions and add the credited points', () => {
  for(const [topic,points] of [[0,38],[1,40],[2,38]]) {
    const s=review('play-claim-'+topic,'play-evidence-'+topic,'play-reasoning-'+topic);
    assert.equal(s.lastReview.judges.map(j=>j.id).join(','),'claim,evidence,reasoning');
    assert.equal(s.lastReview.judges.reduce((sum,j)=>sum+j.points,0),points);
    assert.ok(s.lastReview.judges.every(j=>j.pass));
    assert.equal(s.lastReview.points,points);
    assert.equal(s.playerScore,points);
  }
});

test('weak evidence and mismatched reasoning for the same motion get distinct reviews', () => {
  const evidence=review('play-claim-0','play-evidence-4','play-reasoning-0').lastReview;
  assert.equal(evidence.judges[1].reason,'evidenceCapNotTested');
  assert.equal(evidence.judges[2].reason,'reasoningNeedsEvidence');
  assert.equal(evidence.points,0);
  const reasoning=review('play-claim-0','play-evidence-0','play-reasoning-4').lastReview;
  assert.equal(reasoning.judges[1].pass,true);
  assert.equal(reasoning.judges[2].reason,'reasoningMismatch');
  assert.equal(reasoning.points,0);
});

test('incomplete arguments say what is missing and cannot earn credit', () => {
  const s=review('play-claim-0');
  assert.equal(s.lastReview.judges[1].reason,'evidenceMissing');
  assert.equal(s.lastReview.judges[2].reason,'reasoningMissing');
  assert.equal(s.validSubmissions,0);
});
