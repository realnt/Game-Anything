// Exercise the same pure CER decision function the standalone app calls.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../standalone/Debate-Arena-v2.8.html', import.meta.url), 'utf8');
const catalog = JSON.parse(html.match(/<script[^>]+id="builtin-cases-json"[^>]*>([\s\S]*?)<\/script>/)[1]);
const evaluate = runInNewContext('(' + html.match(/(function evaluateForge\([\s\S]+?\n \})\n\n function submitForge\(/)[1] + ')');

for (const story of catalog) {
  test('CER feedback has the authored speaker or none: ' + story.id, () => {
    for (const stage of story.stages.filter(s => s.counterForge)) {
      const forge = stage.counterForge;
      const combo = forge.validCombos[0];
      const cards = [combo.claim, combo.evidence, combo.reasoning];
      const facts = new Set(combo.requiredFacts);
      assert.equal(evaluate(stage, cards, facts, 'A').ok, true);
      for (const card of forge.cards.filter(c => c.rebuttal)) {
        const proposed = [...cards];
        proposed[['claim', 'evidence', 'reasoning'].indexOf(card.role)] = card.id;
        const result = evaluate(stage, proposed, facts, 'A');
        assert.equal(result.ok, false, card.id);
        assert.equal(result.msg, card.rebuttal, card.id);
        assert.equal(result.speaker, card.speaker, card.id);
      }
      for (const ids of [[...cards].reverse(), [], [cards[0],cards[0],cards[0]]]) {
        const result = evaluate(stage, ids, facts, 'A');
        assert.equal(result.ok, false);
        assert.equal(result.speaker, undefined);
      }
      if (combo.requiredFacts?.length) {
        const missing = evaluate(stage, cards, new Set(), 'A');
        assert.equal(missing.ok, false);
        assert.equal(missing.speaker, undefined);
      }
    }
  });
}
