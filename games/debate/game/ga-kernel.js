// Game-Anything kernel & deterministic headless steps for Debate Arena.
// Turns debate rules into window.GAKernel, window.GAME_RULES, and window.__GA__.
(function () {
  function makeKernel(def, makeReset) {
    let S = null;
    const listeners = [];
    let quiet = false;
    const clone = (x) => JSON.parse(JSON.stringify(x));

    function rand() {
      S._rng = (S._rng + 0x6d2b79f5) >>> 0;
      let t = S._rng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const tools = {
      rand,
      int: (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)),
      pick: (arr) => arr[Math.floor(rand() * arr.length)],
      chance: (p) => rand() < p,
      log: (text, kind) => { S.log.push({ t: S.turn, text, kind: kind || 'info' }); if (S.log.length > 60) S.log.shift(); },
    };
    const emit = (ev, a) => { if (!quiet) listeners.forEach((f) => f(ev, a)); };
    function withoutNotifications(run) {
      const previous = quiet;
      quiet = true;
      try { return run(); }
      finally { quiet = previous; }
    }

    function resetState(seed, setup, descriptor) {
      seed = (seed >>> 0) || 1;
      S = { _rng: Math.imul(seed, 2654435761) >>> 0, seed, turn: 0, log: [] };
      Object.assign(S, def.init(seed, tools));
      if (setup) setup(S);
      emit('reset', descriptor);
    }
    function status() { return def.status(S); }
    function legalActions() { return status() === 'playing' ? def.actions(S) : []; }
    function find(a) {
      const id = typeof a === 'string' ? a : a && a.id;
      return legalActions().find((x) => x.id === id);
    }
    function step(a) {
      const act = find(a);
      if (!act) return false;
      def.apply(S, act, tools);
      S.turn += 1;
      emit('step', act);
      return true;
    }
    return {
      def,
      on: (f) => listeners.push(f),
      get S() { return S; },
      api: {
        version: 1,
        on: (f) => listeners.push(f),
        withoutNotifications,
        reset: makeReset ? makeReset(resetState) : (seed) => resetState(seed),
        state: () => clone(S),
        status,
        legalActions: () => clone(legalActions()),
        step,
        progress: () => Math.max(0, Math.min(1, def.progress(S))),
        snapshot: () => clone(S),
        restore: (snap) => { S = clone(snap); emit('restore'); },
        actionTags: (a) => { const act = find(a); return act && def.tags ? def.tags(S, act) : []; },
        phase: () => (def.phase ? String(def.phase(S)) : 'all'),
      },
    };
  }

  const CARDS = {
    claims: [
      { id: 'c1', type: 'claim', topic: 1, textEn: 'Homework should be capped at 45 minutes.', textZh: '家庭作业应限制在45分钟以内。', value: 20 },
      { id: 'c2', type: 'claim', topic: 2, textEn: 'Video games build critical problem-solving skills.', textZh: '电子游戏能培养关键的问题解决能力。', value: 25 },
      { id: 'c3', type: 'claim', topic: 3, textEn: 'Middle school should start 1 hour later.', textZh: '中学上学时间应该延后一小时。', value: 20 }
    ],
    evidence: [
      { id: 'e1', type: 'evidence', topic: 1, textEn: 'Studies show 2+ hours of homework causes burnout in 7th graders.', textZh: '研究表明，超过2小时的作业会导致七年级学生倦怠。', value: 25 },
      { id: 'e2', type: 'evidence', topic: 2, textEn: 'A 2024 MIT experiment found strategy gamers solved spatial puzzles 30% faster.', textZh: '2024年麻省理工学院实验发现，策略游戏玩家解决空间谜题速度快30%。', value: 30 },
      { id: 'e3', type: 'evidence', topic: 3, textEn: 'Pediatric sleep data confirms adolescents need 9 hours of sleep for optimal cognition.', textZh: '儿科睡眠数据确认青少年需要9小时睡眠以达到最佳认知状态。', value: 25 }
    ],
    reasoning: [
      { id: 'r1', type: 'reasoning', topic: 1, textEn: 'Therefore, balanced workloads protect mental health while maintaining academic rigor.', textZh: '因此，平衡的工作量在保持学术严谨性的同时保护了心理健康。', value: 25 },
      { id: 'r2', type: 'reasoning', topic: 2, textEn: 'Therefore, active interactive challenges train neural pathways more effectively than passive reading.', textZh: '因此，主动互动挑战比被动阅读更能训练神经通路。', value: 30 },
      { id: 'r3', type: 'reasoning', topic: 3, textEn: 'Therefore, aligning school schedules with biological clocks improves attendance and grades.', textZh: '因此，将学校日程与生物钟对齐可提高出勤率和成绩。', value: 25 }
    ],
    fallacies: [
      { id: 'f1', type: 'fallacy', fallacyType: 'strawman', textEn: 'If we limit homework, students will never learn anything and society will collapse!', textZh: '如果我们限制作业，学生将永远学不到任何东西，社会将会崩溃！', counter: 'counter_strawman' },
      { id: 'f2', type: 'fallacy', fallacyType: 'slippery_slope', textEn: 'Playing games for 10 minutes leads straight to dropping out of school entirely!', textZh: '玩10分钟游戏就会直接导致完全辍学！', counter: 'counter_slippery' },
      { id: 'f3', type: 'fallacy', fallacyType: 'ad_hominem', textEn: 'You only want later school start times because you are lazy and just want to sleep!', textZh: '你想要更晚的上学时间只是因为你懒惰只想睡觉！', counter: 'counter_ad_hominem' }
    ],
    counters: [
      { id: 'counter_strawman', type: 'counter', targets: 'strawman', textEn: 'Strawman Check: That exaggerates the claim beyond what was stated.', textZh: '稻草人谬误检验：这夸大了原先的主张。' },
      { id: 'counter_slippery', type: 'counter', targets: 'slippery_slope', textEn: 'Slippery Slope Check: There is no causal chain connecting these events.', textZh: '滑坡谬误检验：这些事件之间没有必然的因果链。' },
      { id: 'counter_ad_hominem', type: 'counter', targets: 'ad_hominem', textEn: 'Ad Hominem Check: Attack the argument, not the speaker!', textZh: '人身攻击谬误检验：请针对论点，而非针对发言者！' }
    ]
  };

  const TOPIC_MAP = {
    'play-claim-0': '1', 'play-claim-1': '2', 'play-claim-2': '3',
    'play-evidence-0': '1', 'play-evidence-1': '2', 'play-evidence-2': '3',
    'play-reasoning-0': '1', 'play-reasoning-1': '2', 'play-reasoning-2': '3'
  };

  function getActiveTopic(S) {
    if (S.slots.claim) return S.slots.claim.id.slice(1);
    if (S.slots.evidence) return S.slots.evidence.id.slice(1);
    if (S.slots.reasoning) return S.slots.reasoning.id.slice(1);
    return null;
  }

  function reviewArgument({ claim, evidence, reasoning }) {
    const evidenceFits = !!(claim && evidence && evidence.topic === claim.topic);
    const reasoningFits = !!(evidenceFits && reasoning && reasoning.topic === claim.topic);
    const judges = [
      { id: 'claim', max: 10, points: claim ? (claim.topic === 2 ? 10 : 8) : 0, pass: !!claim,
        reason: claim ? (claim.topic === 2 ? 'claimPrecise' : 'claimPolicy') : 'claimMissing' },
      { id: 'evidence', max: 14, points: evidenceFits ? 14 : 0, pass: evidenceFits,
        reason: !evidence ? 'evidenceMissing' : !claim ? 'evidenceNeedsClaim' : evidenceFits ? 'evidenceFits' : 'evidenceOffTopic' },
      { id: 'reasoning', max: 16, points: reasoningFits ? 16 : 0, pass: reasoningFits,
        reason: !reasoning ? 'reasoningMissing' : !evidenceFits ? 'reasoningNeedsEvidence' : reasoningFits ? 'reasoningLinks' : 'reasoningOffTopic' }
    ];
    const accepted = !!(claim && evidenceFits && reasoningFits);
    return { judges, accepted, points: accepted ? judges.reduce((sum, judge) => sum + judge.points, 0) : 0 };
  }

  const rules = {
    init(seed, tools) {
      return {
        difficulty: 2,
        round: 1,
        maxRounds: 5,
        playerScore: 0,
        opponentScore: 25,
        targetScore: 160,
        validSubmissions: 0,
        lastReview: null,
        hand: [
          { ...CARDS.claims[0], slot: 0 },
          { ...CARDS.claims[1], slot: 0 },
          { ...CARDS.claims[2], slot: 0 },
          { ...CARDS.evidence[0], slot: 0 },
          { ...CARDS.evidence[1], slot: 0 },
          { ...CARDS.evidence[2], slot: 0 },
          { ...CARDS.reasoning[0], slot: 0 },
          { ...CARDS.reasoning[1], slot: 0 },
          { ...CARDS.reasoning[2], slot: 0 }
        ],
        slots: { claim: null, evidence: null, reasoning: null },
        currentFallacy: null,
        fallacyNeutralized: false,
        nextFallacy: null,
        fallacyTriggeredThisRound: false,
        clearsThisRound: 0,
        lastAction: null
      };
    },
    actions(S) {
      if (S.round > S.maxRounds) return [];
      if (S.currentFallacy) {
        return [
          { id: 'counter_strawman' },
          { id: 'counter_slippery' },
          { id: 'counter_ad_hominem' },
          { id: 'ignore-fallacy', idle: true }
        ];
      }
      // Exactly 4 choices at the start (turn 0): 3 Claims + Challenge (trigger-fallacy)
      if (S.turn === 0 && !S.slots.claim && !S.slots.evidence && !S.slots.reasoning) {
        return [
          { id: 'play-claim-0' },
          { id: 'play-claim-1' },
          { id: 'play-claim-2' },
          { id: 'trigger-fallacy' }
        ];
      }
      const acts = [];
      if (!S.slots.claim) {
        if (S.hand.some((c) => c.id === 'c1')) acts.push({ id: 'play-claim-0' });
        if (S.hand.some((c) => c.id === 'c2')) acts.push({ id: 'play-claim-1' });
        if (S.hand.some((c) => c.id === 'c3')) acts.push({ id: 'play-claim-2' });
      }
      if (!S.slots.evidence) {
        if (S.hand.some((c) => c.id === 'e1')) acts.push({ id: 'play-evidence-0' });
        if (S.hand.some((c) => c.id === 'e2')) acts.push({ id: 'play-evidence-1' });
        if (S.hand.some((c) => c.id === 'e3')) acts.push({ id: 'play-evidence-2' });
      }
      if (!S.slots.reasoning) {
        if (S.hand.some((c) => c.id === 'r1')) acts.push({ id: 'play-reasoning-0' });
        if (S.hand.some((c) => c.id === 'r2')) acts.push({ id: 'play-reasoning-1' });
        if (S.hand.some((c) => c.id === 'r3')) acts.push({ id: 'play-reasoning-2' });
      }

      if (S.slots.claim || S.slots.evidence || S.slots.reasoning) {
        acts.push({ id: 'submit-argument' });
        if (S.clearsThisRound < 1) {
          acts.push({ id: 'clear-slots' });
        }
      }
      if (!S.currentFallacy && !S.fallacyTriggeredThisRound) {
        acts.push({ id: 'trigger-fallacy' });
      }
      acts.push({ id: 'pass', idle: true });
      return acts;
    },
    apply(S, a, tools) {
      S.lastAction = a.id;
      const isEasy = S.difficulty === 1;
      const isRoundOne = S.round === 1;
      const clearDraft = () => {
        for (const card of Object.values(S.slots)) {
          if (card && !S.hand.some((held) => held.id === card.id)) S.hand.push({ ...card, slot: 0 });
        }
        S.slots = { claim: null, evidence: null, reasoning: null };
      };
      const nextRound = () => {
        clearDraft();
        S.round++;
        S.currentFallacy = null;
        S.fallacyTriggeredThisRound = false;
        S.clearsThisRound = 0;
      };

      const openFallacy = () => {
        const index = S.nextFallacy ?? tools.int(0, CARDS.fallacies.length - 1);
        S.currentFallacy = CARDS.fallacies[index];
        S.nextFallacy = (index + 1) % CARDS.fallacies.length;
        S.fallacyNeutralized = false;
        S.fallacyTriggeredThisRound = true;
      };
      const penalizeFallacy = () => {
        S.playerScore = Math.max(0, S.playerScore - 10);
        S.opponentScore += 10;
      };
      const replenishHand = () => {
        if (!S.hand.some((c) => c.id === 'c1')) S.hand.push({ ...CARDS.claims[0], slot: 0 });
        if (!S.hand.some((c) => c.id === 'e1')) S.hand.push({ ...CARDS.evidence[0], slot: 0 });
        if (!S.hand.some((c) => c.id === 'r1')) S.hand.push({ ...CARDS.reasoning[0], slot: 0 });
      };

      const placeCard = (slotKey, cardObj) => {
        S.slots[slotKey] = cardObj;
        S.hand = S.hand.filter((c) => c.id !== cardObj.id);
      };

      if (a.id === 'pass') {
        S.opponentScore += isEasy ? 18 : (isRoundOne ? 10 : 30);
        nextRound();
      } else if (a.id === 'play-claim-0') {
        placeCard('claim', CARDS.claims[0]);
      } else if (a.id === 'play-claim-1') {
        placeCard('claim', CARDS.claims[1]);
      } else if (a.id === 'play-claim-2') {
        placeCard('claim', CARDS.claims[2]);
      } else if (a.id === 'play-evidence-0') {
        placeCard('evidence', CARDS.evidence[0]);
      } else if (a.id === 'play-evidence-1') {
        placeCard('evidence', CARDS.evidence[1]);
      } else if (a.id === 'play-evidence-2') {
        placeCard('evidence', CARDS.evidence[2]);
      } else if (a.id === 'play-reasoning-0') {
        placeCard('reasoning', CARDS.reasoning[0]);
      } else if (a.id === 'play-reasoning-1') {
        placeCard('reasoning', CARDS.reasoning[1]);
      } else if (a.id === 'play-reasoning-2') {
        placeCard('reasoning', CARDS.reasoning[2]);
      } else if (a.id === 'clear-slots') {
        clearDraft();
        S.clearsThisRound = (S.clearsThisRound || 0) + 1;
      } else if (a.id === 'submit-argument') {
        const review = reviewArgument(S.slots);
        S.lastReview = { ...review, round: S.round };
        S.slots = { claim: null, evidence: null, reasoning: null };
        replenishHand();
        if (review.accepted) {
          S.validSubmissions++;
          S.playerScore += review.points;
          S.opponentScore += 8;
          openFallacy();
        } else {
          S.playerScore = Math.max(0, S.playerScore - 40);
          S.opponentScore += isEasy ? 30 : (isRoundOne ? 15 : 65);
          nextRound();
        }
      } else if (a.id === 'trigger-fallacy') {
        openFallacy();
      } else if (a.id === 'counter_strawman' || a.id === 'counter_slippery' || a.id === 'counter_ad_hominem') {
        if (S.currentFallacy?.counter === a.id) {
          S.fallacyNeutralized = true;
          S.playerScore += 15;
        } else {
          penalizeFallacy();
        }
        nextRound();
      } else if (a.id === 'ignore-fallacy') {
        penalizeFallacy();
        nextRound();
      }
      if (isRoundOne && S.opponentScore >= S.targetScore) {
        S.opponentScore = S.targetScore - 10;
      }
    },
    result(S) {
      if (S.round <= S.maxRounds) return null;
      const shortfall = Math.max(0, S.targetScore - S.playerScore);
      const comparison = S.playerScore > S.opponentScore ? 'led'
        : S.playerScore === S.opponentScore ? 'tied' : 'trailed';
      const hasValidCER = S.validSubmissions > 0;
      return {
        won: hasValidCER && shortfall === 0 && comparison === 'led',
        score: S.playerScore,
        opponent: S.opponentScore,
        target: S.targetScore,
        shortfall,
        comparison,
        hasValidCER
      };
    },
    status(S) {
      const result = rules.result(S);
      return !result ? 'playing' : result.won ? 'won' : 'lost';
    },
    progress(S) { return Math.max(0, Math.min(1, S.playerScore / S.targetScore)); },
    tags(S, a) {
      if (a.id === 'submit-argument') {
        if (Object.values(S.slots).some(card => !card)) return ['K1:violate'];
        return ['K1:follow', reviewArgument(S.slots).accepted ? 'K3:follow' : 'K3:violate', 'K4:follow'];
      }
      if (TOPIC_MAP[a.id]) {
        const activeTopic = getActiveTopic(S);
        const cardTopic = TOPIC_MAP[a.id];
        if (activeTopic) {
          return [activeTopic === cardTopic ? 'K3:follow' : 'K3:violate'];
        }
        return [];
      }
      if (a.id === 'ignore-fallacy') return ['K2:violate'];
      if (a.id === 'counter_strawman' || a.id === 'counter_slippery' || a.id === 'counter_ad_hominem') {
        if (S.currentFallacy?.counter === a.id) {
          return ['K2:follow'];
        }
        return ['K2:violate'];
      }
      return [];
    },
    phase(S) { return 'round-' + Math.min(5, Math.max(1, S.round)); },
    env: {
      observe(S) {
        const activeTopic = Number(getActiveTopic(S)) || 0;
        return {
          round: Math.min(S.maxRounds, Math.max(1, S.round)),
          playerScore: S.playerScore,
          opponentScore: S.opponentScore,
          targetScore: S.targetScore,
          hasClaim: S.slots.claim ? 1 : 0,
          hasEvidence: S.slots.evidence ? 1 : 0,
          hasReasoning: S.slots.reasoning ? 1 : 0,
          activeTopic,
          hasFallacy: S.currentFallacy ? 1 : 0,
          opponentStatement: S.currentFallacy?.textEn ?? ''
        };
      },
      task(descriptor, random) {
        const diff = Number(descriptor?.difficulty) || 2;
        if (diff === 1) return { difficulty: 1, targetScore: 100, opponentStartScore: 0 };
        if (diff === 3) return { difficulty: 3, targetScore: 260, opponentStartScore: 80 };
        return { difficulty: 2, targetScore: 160, opponentStartScore: 25 };
      },
      setup(S, { spec }) {
        S.difficulty = spec?.difficulty || 2;
        S.round = 1;
        S.playerScore = 0;
        S.opponentScore = spec?.opponentStartScore ?? 25;
        S.targetScore = spec?.targetScore || 160;
        S.validSubmissions = 0;
        S.lastReview = null;
        S.slots = { claim: null, evidence: null, reasoning: null };
        S.currentFallacy = null;
        S.fallacyNeutralized = false;
        S.nextFallacy = null;
        S.fallacyTriggeredThisRound = false;
        S.clearsThisRound = 0;
        S.lastAction = null;
      },
      verify(S) {
        const st = rules.status(S);
        return {
          success: st === 'won',
          outcome: st === 'playing' ? 'lost' : st,
          score: S.playerScore
        };
      },
      counterfactual(S) {
        const variants = [
          { ...S, _rng: (S._rng ^ 0x5bd1e995) >>> 0 },
          { ...S, seed: (S.seed ^ 1) >>> 0 },
        ];
        if (S.hand && S.hand.length > 1) {
          const alt = JSON.parse(JSON.stringify(S));
          const temp = alt.hand[0];
          alt.hand[0] = alt.hand[alt.hand.length - 1];
          alt.hand[alt.hand.length - 1] = temp;
          variants.push(alt);
        }
        return variants.filter((v) => JSON.stringify(v) !== JSON.stringify(S));
      }
    }
  };

  window.GAKernel = makeKernel;
  window.GAME_RULES = rules;
  if (typeof window !== 'undefined') {
    const K = makeKernel(rules);
    window.__GA__ = K.api;
    window.__GA_READY__ = true;
  }
})();
