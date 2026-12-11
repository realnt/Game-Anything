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
  };

  // Authored classroom scenarios, not claims about real studies.
  const OPPONENT_REPLIES = {
    1: {
      claim: ['Keep exceptions to a homework cap.', '作业时长上限应该允许例外。'],
      evidence: ['In this scenario, a science project required more than 45 minutes for setup and cleanup.', '在这个模拟情境中，一个科学项目仅准备和收尾就超过了 45 分钟。'],
      sound: ['Some projects take longer for practical reasons, so the cap could allow a project exception.', '有些项目由于实际需要会花更久，因此可以为这类项目设置例外。'],
      strawman: ['You want to ban all homework, so your plan would leave students with no practice.', '你想禁止所有作业，那学生就完全没有练习了。'],
      slippery_slope: ['Cap homework and soon nobody will study at all, then every student will fail.', '一限制作业时长，很快就没人学习，接着所有学生都会不及格。'],
      ad_hominem: ['Only a lazy student would want a homework cap, so it is a bad idea.', '只有懒学生才想限制作业时长，所以这个主意不好。']
    },
    2: {
      claim: ['Use strategy games only for the skills they demonstrably practice.', '只把策略游戏用在它确实能练到的技能上。'],
      evidence: ['In this scenario, the game group improved on spatial puzzles; reading was not measured.', '在这个模拟情境中，游戏组的空间谜题成绩提高了，但没有测量阅读表现。'],
      sound: ['The result supports using the game for spatial puzzles, but does not establish wider academic gains.', '结果支持用游戏练空间谜题，却不能证明整体学习成绩会提高。'],
      strawman: ['Your game claim means you want games to replace every lesson.', '你说游戏能练技能，就是想用游戏取代每一节课。'],
      slippery_slope: ['Play a game for ten minutes and students will end up dropping out of school.', '学生只要玩十分钟游戏，最后就会辍学。'],
      ad_hominem: ['You like games too much to have a view worth hearing.', '你太喜欢游戏，所以你的意见不值得听。']
    },
    3: {
      claim: ['Pilot a later school start before adopting it widely.', '先试行推迟到校，再决定是否推广。'],
      evidence: ['In this scenario, a later-start pilot improved sleep, but one bus route needed a new schedule.', '在这个模拟情境中，推迟到校增加了睡眠时间，但一条校车线路需要改时刻。'],
      sound: ['A short pilot can measure the sleep benefit while checking how the new time affects transport.', '短期试点既能测量睡眠收益，也能检查改时间对交通的影响。'],
      strawman: ['You want school to start whenever students feel like showing up.', '按照你的想法，学生想什么时候来，学校就什么时候开课。'],
      slippery_slope: ['Start one hour later and soon everyone will skip morning classes altogether.', '只要推迟一小时，最后所有人都会干脆不上早课。'],
      ad_hominem: ['You only want a later school start because you are lazy.', '你想推迟上学时间只是因为你懒。']
    },
    4: {
      claim: ['Try quieter library spaces before banning group work across the library.', '先尝试划出安静区，不必在整个图书馆禁止小组学习。'],
      evidence: ['In this scenario, students in a quiet zone reported fewer interruptions.', '在这个模拟情境中，安静区的学生报告被打扰的次数更少。'],
      sound: ['A quiet zone can reduce interruptions while keeping another area open for group study.', '安静区能减少干扰，同时还能留出小组学习的地方。'],
      strawman: ['Your proposal means nobody should ever be allowed to talk at school.', '你的提议等于不准任何人在学校说话。'],
      slippery_slope: ['Create a quiet zone and the library will eventually bar all students from entering.', '一设安静区，图书馆最后就会不让任何学生进门。'],
      ad_hominem: ['You dislike noise, so your library argument is not worth considering.', '你讨厌噪音，所以你的图书馆方案不值得考虑。']
    }
  };
  const FALLACY_TYPES = ['strawman', 'slippery_slope', 'ad_hominem'];
  const COUNTER_FOR = {
    strawman: 'counter_strawman', slippery_slope: 'counter_slippery',
    ad_hominem: 'counter_ad_hominem', sound: 'counter_none'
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
        opponentTurn: null,
        currentFallacy: null,
        fallacyNeutralized: false,
        nextFallacy: null,
        clearsThisRound: 0,
        lastAction: null
      };
    },
    actions(S) {
      if (S.round > S.maxRounds) return [];
      if (S.opponentTurn && !S.opponentTurn.heard) return [{ id: 'hear-opponent' }];
      if (S.currentFallacy) {
        return [
          { id: 'counter_strawman' },
          { id: 'counter_slippery' },
          { id: 'counter_ad_hominem' },
          { id: 'counter_none' },
          { id: 'ignore-fallacy', idle: true }
        ];
      }
      if (S.opponentTurn) return [{ id: 'end-round' }];
      if (S.turn === 0) return CARDS.claims.map((_, i) => ({ id: 'play-claim-' + i }));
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
      acts.push({ id: 'pass', idle: true });
      return acts;
    },
    apply(S, a, tools) {
      S.lastAction = a.id;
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
        S.opponentTurn = null;
        S.clearsThisRound = 0;
      };

      const prepareOpponent = (topic, canCounter) => {
        const reply = OPPONENT_REPLIES[topic];
        let kind = 'sound';
        if (canCounter && S.round !== 4) {
          const index = S.nextFallacy ?? tools.int(0, FALLACY_TYPES.length - 1);
          kind = FALLACY_TYPES[index];
          S.nextFallacy = (index + 1) % FALLACY_TYPES.length;
        }
        const [textEn, textZh] = reply[kind];
        S.opponentTurn = {
          topic, claim: reply.claim, evidence: reply.evidence, textEn, textZh,
          fallacyType: kind, counter: COUNTER_FOR[kind], heard: false,
          canCounter, points: kind === 'sound' ? 30 : 20
        };
        S.fallacyNeutralized = false;
      };
      const penalizeFallacy = () => {
        S.playerScore = Math.max(0, S.playerScore - 10);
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
        prepareOpponent(Number(getActiveTopic(S)) || 1, false);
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
        const topic = Number(getActiveTopic(S)) || 1;
        S.lastReview = { ...review, round: S.round };
        S.slots = { claim: null, evidence: null, reasoning: null };
        replenishHand();
        if (review.accepted) {
          S.validSubmissions++;
          S.playerScore += review.points;
        } else {
          S.playerScore = Math.max(0, S.playerScore - 40);
        }
        prepareOpponent(topic, review.accepted);
      } else if (a.id === 'hear-opponent') {
        S.opponentTurn.heard = true;
        S.opponentScore += S.opponentTurn.points;
        if (S.opponentTurn.canCounter) S.currentFallacy = S.opponentTurn;
      } else if (a.id === 'end-round') {
        nextRound();
      } else if (Object.values(COUNTER_FOR).includes(a.id)) {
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
      if (Object.values(COUNTER_FOR).includes(a.id)) {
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
        S.opponentTurn = null;
        S.fallacyNeutralized = false;
        S.nextFallacy = null;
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
