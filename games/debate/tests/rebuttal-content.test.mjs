import { loadCases } from './load-cases.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

const kernel = readFileSync(new URL('fixtures/legacy-debate-kernel.js', import.meta.url), 'utf8');
const authoredCases = [
  { evidence: [/set up overnight.*no longer than 45 minutes/, /留到第二天.*不超过 45 分钟/],
    reasoning: [/without one uninterrupted block/, /不必连续做完/], objection: [/continuous block/, /必须连续/],
    opponentEvidence: [/more than 45 minutes for setup and cleanup/, /准备和收尾需要超过 45 分钟/] },
  { evidence: [/three simulated sessions.*five-minute timer.*20 minutes/, /三次.*五分钟计时.*20 分钟/],
    reasoning: [/earlier warm-up overran.*three timed sessions/, /曾经超时.*三次计时热身/], objection: [/overrun repeats/, /再次超时/],
    opponentEvidence: [/ten minutes over/, /超时了十分钟/] },
  { evidence: [/without canceling any stops/, /没有取消任何站点/],
    reasoning: [/not that the change is free or disruption-free/, /不代表调整没有成本或不会造成不便/], objection: [/transport costs/, /交通成本/],
    opponentEvidence: [/later-start pilot/, /推迟到校的试点/] },
  { evidence: [/peak periods.*24 usable seats.*24 usable seats.*excluded blocked seats/, /高峰时段.*24 个可用座位.*24 个可用座位.*排除/],
    reasoning: [/not for every quiet-zone design/, /不代表所有安静区设计/], objection: [/seating loss/, /减少了可用座位/],
    opponentEvidence: [/six seats unavailable during peak hours/, /高峰时有六个座位无法使用/] }
];

test('each objection is met by relevant evidence and a bounded rebuttal in both languages', () => {
  authoredCases.forEach((check, i) => {
    const window = {};
    loadCases(window);
    runInNewContext(kernel,{window});
    const g = window.__GA__;
    g.reset(1);
    // Round 4 always gives Riley's sound reasoning, not a fallacy variant.
    g.restore({...g.snapshot(), round:4, motionTopic:i+1});
    for (const id of ['play-claim-'+i, 'play-evidence-'+(i+8), 'play-reasoning-'+(i+4), 'submit-argument', 'hear-opponent']) {
      assert.equal(g.step(id),true,id);
    }
    const { opponentTurn: riley, playerTurn: player } = g.state();
    assert.equal(player.review.rebuttalBonus,5);
    assert.equal(riley.fallacyType,'sound');
    ['textEn','textZh'].forEach((key, language) => {
      assert.match(player.slots.evidence[key], check.evidence[language]);
      assert.match(player.slots.reasoning[key], check.reasoning[language]);
      assert.match(riley[key], check.objection[language]);
      assert.match(riley.evidence[language], check.opponentEvidence[language]);
    });
  });
});
