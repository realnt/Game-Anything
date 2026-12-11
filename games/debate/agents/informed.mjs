// Rule-aware baseline agent for Debate Arena.
// Reads { observation, legal } and constructs aligned CER triads (topic 1, 2, or 3)
// while countering opponent fallacies.

export function reset() {}

export function act({ observation: o, legal }) {
  const ids = new Set(legal.map((a) => a.id));

  // 1. Neutralize active opponent fallacy first
  if (o.hasFallacy) {
    if (ids.has('counter-fallacy')) return 'counter-fallacy';
    for (const c of ['counter_strawman', 'counter_slippery', 'counter_ad_hominem']) {
      if (ids.has(c)) return c;
    }
  }

  // 2. Submit once Claim, Evidence, and Reasoning slots are all filled
  if (o.hasClaim && o.hasEvidence && o.hasReasoning && ids.has('submit-argument')) {
    return 'submit-argument';
  }

  // 3. Pick cards matching the active topic (or start topic 1 -> 2 -> 3)
  const topics = o.activeTopic ? [o.activeTopic, 1, 2, 3] : [1, 2, 3];
  for (const t of topics) {
    const idx = t - 1;
    if (!o.hasClaim && ids.has(`play-claim-${idx}`)) return `play-claim-${idx}`;
    if (!o.hasEvidence && ids.has(`play-evidence-${idx}`)) return `play-evidence-${idx}`;
    if (!o.hasReasoning && ids.has(`play-reasoning-${idx}`)) return `play-reasoning-${idx}`;
  }

  // 4. Fallback to any non-idle legal action
  const fallback = legal.find((a) => !a.idle && a.id !== 'clear-slots');
  return fallback ? fallback.id : (legal[0]?.id || 'pass');
}
