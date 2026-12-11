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

  const CASES = window.DEBATE_CASES;
  const CARDS = CASES.cards;
  const OPPONENT_REPLIES = Object.fromEntries(CASES.motions.map(motion => [motion.id, motion.opponent]));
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

  function reviewArgument({ claim, evidence, reasoning }, motionTopic) {
    const claimFits = claim?.topic === motionTopic;
    const onTopic = !!(claimFits && evidence && evidence.topic === motionTopic);
    const evidenceFits = onTopic && evidence.quality !== 'weak';
    const reasoningOnTopic = !!(reasoning && reasoning.topic === motionTopic);
    const reasoningFits = evidenceFits && reasoningOnTopic && !!reasoning.rebuttal === !!evidence.rebuttal;
    const judges = [
      { id: 'claim', max: 10, points: claimFits ? (claim.topic === 2 ? 10 : 8) : 0, pass: claimFits,
        reason: claim ? (claim.topic === 2 ? 'claimPrecise' : 'claimPolicy') : 'claimMissing' },
      { id: 'evidence', max: 14, points: evidenceFits ? 14 : 0, pass: evidenceFits,
        reason: !evidence ? 'evidenceMissing' : !claim ? 'evidenceNeedsClaim' : evidenceFits ? 'evidenceFits' : onTopic ? (evidence.feedback ?? 'evidenceWeak') : 'evidenceOffTopic' },
      { id: 'reasoning', max: 16, points: reasoningFits ? 16 : 0, pass: reasoningFits,
        reason: !reasoning ? 'reasoningMissing' : !evidenceFits ? 'reasoningNeedsEvidence' : reasoningFits ? 'reasoningLinks' : reasoningOnTopic ? 'reasoningMismatch' : 'reasoningOffTopic' }
    ];
    const accepted = claimFits && evidenceFits && reasoningFits;
    const rebuttalBonus = accepted && evidence.rebuttal && reasoning.rebuttal ? 5 : 0;
    return { judges, accepted, rebuttalBonus, points: accepted ? judges.reduce((sum, judge) => sum + judge.points, 0) + rebuttalBonus : 0 };
  }

  const REVISIONS = ['challenge-start-proof', 'challenge-record-caution', 'challenge-tutoring-proof'];
  const CHALLENGE_POINTS = 5;

  function reviewRevision(record, choice) {
    const before = record?.tutoringBefore;
    const after = record?.tutoringAfter;
    const tutoringIncreased = Number.isFinite(before) && Number.isFinite(after) && after > before;
    return choice === 'challenge-record-caution' && tutoringIncreased;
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
        motionTopic: 1,
        playerTurn: null,
        history: [],
        evidenceChallenge: null,
        challengeUsed: false,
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
      const challenge = S.evidenceChallenge;
      if (challenge) {
        if (challenge.result) return [{ id: 'challenge-continue' }];
        if (!challenge.record) return [
          ...(S.seed % 2 ? ['challenge-question-scores', 'challenge-question-bus'] : ['challenge-question-bus', 'challenge-question-scores']),
          'challenge-skip'
        ].map(id => ({ id }));
        const offset = S.seed % REVISIONS.length;
        return [...REVISIONS.slice(offset), ...REVISIONS.slice(0, offset),
          ...(challenge.choice ? ['challenge-submit'] : []), 'challenge-skip'].map(id => ({ id }));
      }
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
      const acts = S.hand
        .filter(card => card.topic === S.motionTopic && !S.slots[card.type] &&
          (S.slots.claim ? card.type !== 'claim' : card.type === 'claim'))
        .map(card => ({ id: card.actionId }));
      if (S.round === 1 && !S.slots.claim && S.clearsThisRound === 0) {
        for (const topic of rules.motionIds()) if (topic !== S.motionTopic) acts.push({ id: 'select-motion-' + topic });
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
        if (S.opponentTurn && S.playerTurn) {
          S.history.push({ round: S.round, topic: S.motionTopic,
            player: S.playerTurn, opponent: S.opponentTurn, challenge: S.evidenceChallenge });
        }
        S.playerTurn = null;
        S.evidenceChallenge = null;
        clearDraft();
        S.round++;
        S.hand = deal(S.seed, S.round);
        S.currentFallacy = null;
        S.opponentTurn = null;
        S.clearsThisRound = 0;
      };

      const finishDebate = () => {
        if (S.motionTopic !== CASES.challenge.topic || S.challengeUsed || !S.playerTurn?.review?.accepted) return nextRound();
        S.challengeUsed = true;
        S.currentFallacy = null;
        S.evidenceChallenge = {
          record: null, choice: null, attempts: [], result: null, askedAboutBus: false
        };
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

      const challenge = S.evidenceChallenge;
      if (challenge) {
        if (a.id === 'challenge-continue' || a.id === 'challenge-skip') {
          nextRound();
        } else if (a.id === 'challenge-question-scores') {
          challenge.record = { ...CASES.challenge.record };
        } else if (a.id === 'challenge-question-bus') {
          challenge.askedAboutBus = true;
        } else if (REVISIONS.includes(a.id)) {
          challenge.choice = a.id;
        } else if (a.id === 'challenge-submit') {
          const accepted = reviewRevision(challenge.record, challenge.choice);
          challenge.attempts.push(challenge.choice);
          if (accepted) {
            S.playerScore += CHALLENGE_POINTS;
            challenge.result = 'accepted';
          } else if (challenge.attempts.length === 2) {
            challenge.result = 'rejected';
          } else {
            challenge.choice = null;
          }
        }
        return;
      }

      if (a.id.startsWith('select-motion-')) {
        S.motionTopic = Number(a.id.split('-').at(-1));
      } else if (a.id === 'pass') {
        S.playerTurn = { passed: true, slots: null, review: null };
        prepareOpponent(S.motionTopic, false);
      } else if (ACTION_CARDS[a.id]) {
        const card = ACTION_CARDS[a.id];
        placeCard(card.type, card);
      } else if (a.id === 'clear-slots') {
        clearDraft();
        S.clearsThisRound = (S.clearsThisRound || 0) + 1;
      } else if (a.id === 'submit-argument') {
        const review = reviewArgument(S.slots, S.motionTopic);
        S.playerTurn = { passed: false, slots: S.slots, review };
        S.lastReview = { ...review, round: S.round };
        S.slots = { claim: null, evidence: null, reasoning: null };
        if (review.accepted) {
          S.validSubmissions++;
          S.playerScore += review.points;
        } else {
          S.playerScore = Math.max(0, S.playerScore - 40);
        }
        prepareOpponent(S.motionTopic, review.accepted);
      } else if (a.id === 'hear-opponent') {
        S.opponentTurn.heard = true;
        S.opponentScore += S.opponentTurn.points;
        if (S.opponentTurn.canCounter) S.currentFallacy = S.opponentTurn;
      } else if (a.id === 'end-round') {
        finishDebate();
      } else if (Object.values(COUNTER_FOR).includes(a.id)) {
        if (S.currentFallacy?.counter === a.id) {
          S.fallacyNeutralized = true;
          S.playerScore += 15;
        } else {
          penalizeFallacy();
        }
        finishDebate();
      } else if (a.id === 'ignore-fallacy') {
        penalizeFallacy();
        finishDebate();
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
        return ['K1:follow', reviewArgument(S.slots, S.motionTopic).accepted ? 'K3:follow' : 'K3:violate', 'K4:follow'];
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
    motionIds() { return CASES.motions.map(motion => motion.id); },
    motion(topic) {
      const motion = CASES.motions.find(motion => motion.id === topic);
      const claim = CARDS.claims.find(card => card.id === motion.openingClaim);
      return { en: claim.textEn, zh: claim.textZh, against: OPPONENT_REPLIES[topic].claim };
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
          motionTopic: S.motionTopic,
          hasFallacy: S.currentFallacy ? 1 : 0,
          challengeStage: !S.evidenceChallenge ? 0 : S.evidenceChallenge.result ? 3 : S.evidenceChallenge.record ? 2 : 1,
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
        S.motionTopic = 1;
        S.playerTurn = null;
        S.history = [];
        S.evidenceChallenge = null;
        S.challengeUsed = false;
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
