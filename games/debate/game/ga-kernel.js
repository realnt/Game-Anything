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
      {"id": "c1", "type": "claim", "topic": 1, "textEn": "Test a 45-minute homework cap for one month.", "textZh": "试行一个月，把每日作业限制在 45 分钟内。"},
      {"id": "c2", "type": "claim", "topic": 2, "textEn": "Try a strategy-game warm-up before spatial-puzzle practice.", "textZh": "做空间谜题前，先用策略游戏热身。"},
      {"id": "c3", "type": "claim", "topic": 3, "textEn": "Trial a one-hour-later start to see if students sleep longer.", "textZh": "试行推迟一小时上学，观察学生睡眠是否增加。"},
      {"id": "c4", "type": "claim", "topic": 4, "textEn": "Pilot a quiet zone rather than requiring silence throughout the library.", "textZh": "先试行图书馆安静区，而不是要求全馆保持安静。"},
    ],
    evidence: [
      {"id": "e1", "type": "evidence", "topic": 1, "textEn": "In the school simulation, the capped group reported less fatigue and kept the same average quiz score during the trial.", "textZh": "在学校模拟情境中，限制时长的小组在试点期间报告的疲劳更少，而平均小测成绩保持不变。", "quality": "direct"},
      {"id": "e2", "type": "evidence", "topic": 2, "textEn": "In the class simulation, students assigned the game warm-up solved more spatial puzzles than those assigned a word warm-up.", "textZh": "在课堂模拟情境中，分到游戏热身组的学生比文字热身组解出了更多空间谜题。", "quality": "direct"},
      {"id": "e3", "type": "evidence", "topic": 3, "textEn": "In the trial scenario, the class starting an hour later averaged 40 more minutes of sleep than the matched comparison class.", "textZh": "在模拟试点中，晚一小时上课的班级比条件相近的对照班平均多睡了 40 分钟。", "quality": "direct"},
      {"id": "e4", "type": "evidence", "topic": 4, "textEn": "In the library simulation, quiet-zone users reported fewer interruptions while the group area remained in use.", "textZh": "在图书馆模拟情境中，安静区使用者报告受到的干扰更少，小组区也仍有人使用。", "quality": "direct"},
      {"id": "e5", "type": "evidence", "topic": 1, "textEn": "Two friends say homework feels long, but neither tried the cap or reported quiz results.", "textZh": "两个朋友说作业耗时很长，但他们都没试过时长上限，也没提供小测结果。", "quality": "weak"},
      {"id": "e6", "type": "evidence", "topic": 2, "textEn": "A poll found that most of the class likes video games. It did not test puzzle performance.", "textZh": "投票显示班上大多数人喜欢电子游戏，但没有测试解题表现。", "quality": "weak"},
      {"id": "e7", "type": "evidence", "topic": 3, "textEn": "A student likes the idea of a later start but did not track their sleep.", "textZh": "一名学生喜欢晚一点上学，但没有记录自己的睡眠时间。", "quality": "weak"},
      {"id": "e8", "type": "evidence", "topic": 4, "textEn": "A poster says quiet is important. It does not compare spaces or interruptions.", "textZh": "一张海报说安静很重要，但没比较不同区域或被打扰的情况。", "quality": "weak"},
    ],
    reasoning: [
      {"id": "r1", "type": "reasoning", "topic": 1, "textEn": "The trial suggests a cap could reduce fatigue without hurting these quiz results, so it is worth testing here.", "textZh": "试点表明时长上限可能减轻疲劳，又不影响这次小测成绩，所以值得在本校试行。"},
      {"id": "r2", "type": "reasoning", "topic": 2, "textEn": "The comparison supports trying the warm-up for this kind of puzzle, not claiming that games improve every skill.", "textZh": "这组对照支持在这类谜题前试用游戏热身，但不能证明游戏能提高所有能力。"},
      {"id": "r3", "type": "reasoning", "topic": 3, "textEn": "The comparison suggests the extra morning time may improve sleep; a trial here can test whether that benefit repeats.", "textZh": "这组对照表明早上多出的时间可能改善睡眠；本校可试点验证这一收益。"},
      {"id": "r4", "type": "reasoning", "topic": 4, "textEn": "The simulated result supports separating quiet and group activities rather than banning group work everywhere.", "textZh": "模拟结果支持将安静学习与小组活动分区，而不是全馆禁止小组学习。"},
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

  const ACTION_CARDS = Object.fromEntries(
    Object.values(CARDS).flatMap(cards => cards.map((card, index) => {
      const actionId = 'play-' + card.type + '-' + index;
      return [actionId, { ...card, slot: 0, actionId }];
    }))
  );

  function deal(seed, round = 1) {
    const cards = Object.values(ACTION_CARDS).map(card => ({ ...card }));
    if (seed === 1 && round === 1) return cards;
    let state = (seed ^ Math.imul(round, 2654435761)) >>> 0;
    for (let i = cards.length - 1; i > 0; i--) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(state / 4294967296 * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  function getActiveTopic(S) {
    return (S.slots.claim ?? S.slots.evidence ?? S.slots.reasoning)?.topic ?? null;
  }

  function reviewArgument({ claim, evidence, reasoning }) {
    const onTopic = !!(claim && evidence && evidence.topic === claim.topic);
    const evidenceFits = onTopic && evidence.quality !== 'weak';
    const reasoningFits = !!(evidenceFits && reasoning && reasoning.topic === claim.topic);
    const judges = [
      { id: 'claim', max: 10, points: claim ? (claim.topic === 2 ? 10 : 8) : 0, pass: !!claim,
        reason: claim ? (claim.topic === 2 ? 'claimPrecise' : 'claimPolicy') : 'claimMissing' },
      { id: 'evidence', max: 14, points: evidenceFits ? 14 : 0, pass: evidenceFits,
        reason: !evidence ? 'evidenceMissing' : !claim ? 'evidenceNeedsClaim' : evidenceFits ? 'evidenceFits' : onTopic ? 'evidenceWeak' : 'evidenceOffTopic' },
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
        hand: deal(seed),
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
      if (S.turn === 0) return S.hand.filter(card => card.type === 'claim').map(card => ({ id: card.actionId }));
      const acts = S.hand.filter(card => !S.slots[card.type]).map(card => ({ id: card.actionId }));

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
        S.hand = deal(S.seed, S.round);
        S.currentFallacy = null;
        S.opponentTurn = null;
        S.clearsThisRound = 0;
      };

      const prepareOpponent = (topic, canCounter) => {
        const reply = OPPONENT_REPLIES[topic];
        let kind = 'sound';
        if (canCounter && S.round !== 4) {
          const index = S.nextFallacy ?? S.seed % FALLACY_TYPES.length;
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
      const placeCard = (slotKey, cardObj) => {
        S.slots[slotKey] = cardObj;
        S.hand = S.hand.filter((c) => c.id !== cardObj.id);
      };

      if (a.id === 'pass') {
        prepareOpponent(Number(getActiveTopic(S)) || 1, false);
      } else if (ACTION_CARDS[a.id]) {
        const card = ACTION_CARDS[a.id];
        placeCard(card.type, card);
      } else if (a.id === 'clear-slots') {
        clearDraft();
        S.clearsThisRound = (S.clearsThisRound || 0) + 1;
      } else if (a.id === 'submit-argument') {
        const review = reviewArgument(S.slots);
        const topic = Number(getActiveTopic(S)) || 1;
        S.lastReview = { ...review, round: S.round };
        S.slots = { claim: null, evidence: null, reasoning: null };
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
      if (ACTION_CARDS[a.id]) {
        const activeTopic = getActiveTopic(S);
        const card = ACTION_CARDS[a.id];
        if (activeTopic) {
          return [activeTopic === card.topic && card.quality !== 'weak' ? 'K3:follow' : 'K3:violate'];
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
    openingKey(seed) { return deal(seed).filter(card => card.type === 'claim').map(card => card.id).join(','); },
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
