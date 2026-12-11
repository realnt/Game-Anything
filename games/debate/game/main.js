class DebateGame {
  constructor() {
    this.G = window.__GA__;
    this.stage = document.getElementById('stage');
    this.ctx = this.stage ? this.stage.getContext('2d') : null;
    this.reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.burstTime = 0;
    this.burstColor = '#ffd700';
    this.revision = 0;
    this.lastAction = 'idle';
    this.particles = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 53) % 100) / 100,
      y: ((i * 37) % 100) / 100,
      r: 2 + (i % 4),
      sp: 0.00015 + (i % 5) * 0.00005
    }));

    window.__GA_LIFE__ = () => {
      const W = window.innerWidth || 1280;
      const H = window.innerHeight || 800;
      const y = Math.round(H * 0.34);
      const state = this.revision > 0 ? 'reacting' : 'idle';
      return {
        actors: [
          { id: 'judge-larry', x: Math.round(W * 0.24), y, height: 64, action: this.lastAction, revision: this.revision, state },
          { id: 'judge-emma', x: Math.round(W * 0.50), y, height: 64, action: this.lastAction, revision: this.revision, state },
          { id: 'judge-pam', x: Math.round(W * 0.76), y, height: 64, action: this.lastAction, revision: this.revision, state }
        ]
      };
    };
  }

  triggerPulse(color = '#ffd700', actionId = 'step') {
    this.burstTime = performance.now();
    this.burstColor = color;
    this.revision += 1;
    this.lastAction = actionId;
    this.drawStage(this.burstTime);
  }

  startLoop() {
    const resize = () => {
      if (!this.stage) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = this.stage.getBoundingClientRect();
      this.stage.width = Math.max(1, Math.round((rect.width || window.innerWidth) * dpr));
      this.stage.height = Math.max(1, Math.round((rect.height || window.innerHeight) * dpr));
      this.drawStage(performance.now());
    };
    window.addEventListener('resize', resize);
    resize();

    const tick = (now) => {
      this.drawStage(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  drawStage(now) {
    if (!this.ctx || !this.stage) return;
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const W = (this.stage.width || 1280) / dpr;
    const H = (this.stage.height || 800) / dpr;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Deep auditorium backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#14192d');
    grad.addColorStop(0.55, '#1e2642');
    grad.addColorStop(1, '#111526');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Three judge podiums in the open upper-center stage
    const podiumX = [W * 0.24, W * 0.50, W * 0.76];
    const podiumColors = ['#4ecca3', '#38bdf8', '#fb923c'];
    const phase = this.reduced ? 0 : now * 0.0022;

    podiumX.forEach((px, idx) => {
      const sway = this.reduced ? 0 : Math.sin(phase + idx * 1.4) * 24;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px - 110 + sway, H * 0.48);
      ctx.lineTo(px + 110 + sway, H * 0.48);
      ctx.closePath();
      ctx.fillStyle = idx === 1 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(255, 215, 0, 0.12)';
      ctx.fill();

      ctx.fillStyle = '#273152';
      ctx.fillRect(px - 60, H * 0.41, 120, 22);
      ctx.fillStyle = podiumColors[idx];
      ctx.beginPath();
      ctx.arc(px, H * 0.37, 18 + (this.reduced ? 0 : Math.sin(phase * 1.5 + idx) * 3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Ambient floating dust motes (continuous idle motion when not reduced-motion)
    if (!this.reduced) {
      ctx.fillStyle = 'rgba(255, 215, 0, 0.38)';
      this.particles.forEach((p, idx) => {
        const x = (((p.x + now * p.sp * (idx % 2 === 0 ? 1 : -0.7)) % 1) + 1) % 1 * W;
        const y = (((p.y - now * p.sp * 0.8) % 1) + 1) % 1 * H;
        ctx.beginPath();
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Evolving action-driven shockwave (0..450ms normal; static after 32ms under reduced-motion)
    const dt = now - this.burstTime;
    if (this.burstTime > 0 && dt >= 0) {
      if (this.reduced) {
        // Static border & podium glow so 32ms and 160ms captures match identically
        ctx.strokeStyle = this.burstColor;
        ctx.lineWidth = 8;
        ctx.strokeRect(12, 12, W - 24, H - 24);
      } else if (dt <= 450) {
        const t = dt / 450;
        const radius = 36 + t * Math.min(W, H) * 0.32;
        ctx.strokeStyle = this.burstColor;
        ctx.lineWidth = Math.max(2, 10 * (1 - t));
        ctx.globalAlpha = Math.max(0.2, 1 - t * 0.8);
        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.36, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(W * 0.5, H * 0.36, radius * 0.62, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  async init() {
    this.startLoop();
    await window.i18n.init();
    const seed = this.matchSeed();
    if (this.G) {
      this.G.reset(seed);
      this.G.on((ev, act) => {
        if (ev === 'reset') {
          this.revision = 0;
          this.lastAction = 'idle';
        } else if (ev === 'step') {
          this.triggerPulse('#4ecca3', act?.id || 'step');
        }
        this.syncFromState();
      });
    }
    this.setupListeners();
    this.syncFromState();
  }

  matchSeed(previous) {
    const fixed = Number(new URLSearchParams(window.location.search).get('seed'));
    if (Number.isInteger(fixed) && fixed >= 1 && fixed <= 0xffffffff) return fixed;
    const rules = window.GAME_RULES;
    const oldOrder = previous ? rules.openingKey(previous) : '';
    const random = window.crypto.getRandomValues(new Uint32Array(1))[0] || 1;
    let seed = random;
    // Try adjacent seeds so a new match changes both the opening hand and the fallacy order.
    for (let attempt = 0; previous && attempt < 128; attempt++) {
      if (seed % 3 !== previous % 3 && rules.openingKey(seed) !== oldOrder) break;
      seed = seed === 0xffffffff ? 1 : seed + 1;
    }
    return seed;
  }

  setupListeners() {
    const runStep = (actionId, color) => {
      this.triggerPulse(color, actionId);
      this.G?.step(actionId);
      this.syncFromState();
    };

    document.getElementById('motion-select').onchange = (event) => {
      runStep('select-motion-' + event.target.value, '#38bdf8');
    };

    document.getElementById('btn-clear').onclick = (event) => {
      window.audio?.playCardPlay();
      runStep('clear-slots', '#fb923c');
      if (event.detail === 0) this.focusNextCard();
    };

    document.getElementById('btn-submit').onclick = () => {
      window.audio?.playSuccess();
      runStep('submit-argument', '#4ecca3');
      if (!this.activeDialog) document.getElementById('judge-review-title').focus();
    };

    document.getElementById('btn-pass').onclick = (event) => {
      runStep('pass', '#38bdf8');
      if (event.detail === 0 && !this.activeDialog) this.focusNextCard();
    };

    const answerFallacy = (actionId) => {
      const fallacy = this.G?.state()?.currentFallacy;
      if (!fallacy || !this.G.legalActions().some(({ id }) => id === actionId)) return;
      this.fallacyFeedback = {
        type: fallacy.fallacyType,
        result: actionId === fallacy.counter ? 'correct' : actionId === 'ignore-fallacy' ? 'skipped' : 'wrong'
      };
      runStep(actionId, actionId === fallacy.counter ? '#4ecca3' : '#e94560');
    };
    for (const [id, action] of [
      ['btn-counter-strawman', 'counter_strawman'],
      ['btn-counter-slippery', 'counter_slippery'],
      ['btn-counter-adhominem', 'counter_ad_hominem'],
      ['btn-counter-none', 'counter_none'],
      ['btn-ignore', 'ignore-fallacy']
    ]) {
      document.getElementById(id).onclick = () => answerFallacy(action);
    }
    document.getElementById('btn-hear-opponent').onclick = () => {
      runStep('hear-opponent', '#38bdf8');
      (document.querySelector('#opponent-answers:not(.hidden) button') ??
        document.getElementById('btn-end-round')).focus();
    };
    document.getElementById('btn-end-round').onclick = () => {
      runStep('end-round', '#38bdf8');
      if (!this.activeDialog) this.focusNextCard();
    };
    document.getElementById('btn-continue').onclick = () => {
      this.fallacyFeedback = null;
      this.syncFromState();
      if (!this.activeDialog) this.focusNextCard();
    };

    document.getElementById('btn-restart').onclick = () => {
      const seed = this.matchSeed(this.G?.state()?.seed);
      this.G?.reset(seed);
      this.revision = 0;
      this.lastAction = 'idle';
      this.syncFromState();
      this.focusNextCard();
    };

    const switchLanguage = async () => {
      const next = window.i18n.locale === 'en' ? 'zh-CN' : 'en';
      await window.i18n.loadLocale(next);
      this.syncFromState();
    };
    document.getElementById('lang').onclick = switchLanguage;
    document.getElementById('challenge-lang').onclick = switchLanguage;
    document.getElementById('challenge-actions').onclick = (event) => {
      const action = event.target.closest('button')?.dataset.gaAction;
      if (!action) return;
      runStep(action, '#38bdf8');
      const next = this.G.state().evidenceChallenge;
      if (!this.activeDialog) this.focusNextCard();
      else if (next) {
        const replacement = [...document.getElementById('challenge-actions').querySelectorAll('button')]
          .find(button => button.dataset.gaAction === action);
        (replacement ?? document.getElementById('challenge-title')).focus();
      }
    };

    ['slot-claim', 'slot-evidence', 'slot-reasoning'].forEach((id) => {
      document.getElementById(id).onclick = () => runStep('clear-slots', '#fb923c');
    });
    for (const dialog of document.querySelectorAll('[role="dialog"]')) {
      dialog.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab') return;
        const controls = this.dialogControls(dialog);
        if (!controls.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && (document.activeElement === first || !controls.includes(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !controls.includes(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      });
    }
  }

  dialogControls(dialog) {
    return [...dialog.querySelectorAll('button:enabled, summary')]
      .filter(control => control.getClientRects().length > 0);
  }

  focusNextCard() {
    const slots = this.G?.state()?.slots;
    if (!slots) return;
    const next = ['claim', 'evidence', 'reasoning'].find(type => !slots[type]);
    const selector = next ? '#player-hand button.' + next + ':enabled' : '#btn-submit:enabled';
    (document.querySelector(selector) ?? document.querySelector('#btn-submit:enabled'))?.focus();
  }

  syncFromState() {
    if (!this.G) return;
    const S = this.G.state();
    if (!S) return;

    this.updateStaticCopy(S.targetScore);

    document.getElementById('round-val').innerText = Math.min(S.round, S.maxRounds);
    document.getElementById('player-score-val').innerText = S.playerScore;
    document.getElementById('opponent-score-val').innerText = S.opponentScore;
    document.getElementById('target-score-val').innerText = S.targetScore;

    const confirmedEl = document.getElementById('confirmed-banner');
    if (S.lastAction?.startsWith('play-claim-')) {
      confirmedEl.innerText = window.i18n.t('confirmedFirst');
      confirmedEl.classList.remove('hidden');
    } else {
      confirmedEl.classList.add('hidden');
    }

    this.renderMotion(S);
    this.renderHistory(S.history);
    this.renderSlots(S.slots);
    this.renderHand(S.hand, S);
    this.renderReview(S.lastReview, 'judge-review', 'judge-review-title', 'judge-feedback');
    this.renderReview(S.opponentTurn && S.lastReview?.round === S.round ? S.lastReview : null,
      'modal-judge-review', 'modal-judge-title', 'modal-judge-feedback');

    const submitBtn = document.getElementById('btn-submit');
    const clearBtn = document.getElementById('btn-clear');
    const passBtn = document.getElementById('btn-pass');
    const legalIds = new Set((this.G?.legalActions() || []).map((a) => a.id));

    submitBtn.disabled = !legalIds.has('submit-argument');
    clearBtn.disabled = !legalIds.has('clear-slots');
    passBtn.disabled = !legalIds.has('pass');

    const fallacyModal = document.getElementById('modal-fallacy');
    const gameoverModal = document.getElementById('modal-gameover');
    const status = this.G.status();

    const feedbackModal = document.getElementById('modal-fallacy-result');
    feedbackModal.classList.toggle('hidden', !this.fallacyFeedback);
    const challengeModal = document.getElementById('modal-evidence');
    const showChallenge = !!S.evidenceChallenge && !this.fallacyFeedback && status === 'playing';
    challengeModal.classList.toggle('hidden', !showChallenge);
    if (showChallenge) this.renderChallenge(S.evidenceChallenge, legalIds);
    document.querySelector('header').inert = !!(S.opponentTurn || this.fallacyFeedback || status !== 'playing');
    document.querySelector('.bottom-dock').inert = document.querySelector('header').inert;
    if (this.fallacyFeedback) {
      const { type, result } = this.fallacyFeedback;
      const t = (key) => window.i18n.t(key);
      document.getElementById('fallacy-feedback-title').innerText = t('fallacyResult.' + result);
      document.getElementById('fallacy-feedback').innerText = t('fallacyExplain.' + type);
      document.getElementById('btn-continue').innerText = t('continue');
      fallacyModal.classList.add('hidden');
      gameoverModal.classList.add('hidden');
    } else if (showChallenge) {
      fallacyModal.classList.add('hidden');
      gameoverModal.classList.add('hidden');
    } else if (S.opponentTurn && status === 'playing') {
      const turn = S.opponentTurn;
      const t = (key) => window.i18n.t(key);
      const locale = window.i18n.locale === 'zh-CN' ? 1 : 0;
      fallacyModal.classList.remove('hidden');
      gameoverModal.classList.add('hidden');
      document.getElementById('opponent-turn-cer').classList.toggle('hidden', !turn.heard);
      document.getElementById('opponent-claim').innerText = turn.claim[locale];
      document.getElementById('opponent-evidence').innerText = turn.evidence[locale];
      document.getElementById('modal-fallacy-text').innerText = locale ? turn.textZh : turn.textEn;
      document.getElementById('opponent-prompt').innerText = t(!turn.heard ? 'opponentAwait' : turn.canCounter ? 'opponentEvaluate' : 'opponentNoCounter');
      document.getElementById('btn-hear-opponent').classList.toggle('hidden', turn.heard);
      const guide = document.getElementById('fallacy-guide');
      guide.classList.toggle('hidden', !turn.heard || !turn.canCounter);
      if (!turn.heard) guide.open = false;
      document.getElementById('opponent-answers').classList.toggle('hidden', !turn.heard || !turn.canCounter);
      document.getElementById('btn-end-round').classList.toggle('hidden', !turn.heard || turn.canCounter);
    } else {
      fallacyModal.classList.add('hidden');
      if (status === 'won' || status === 'lost') {
        gameoverModal.classList.remove('hidden');
        this.renderVerdict(window.GAME_RULES.result(S));
      } else {
        gameoverModal.classList.add('hidden');
      }
    }

    const active = [challengeModal, fallacyModal, feedbackModal, gameoverModal]
      .find(dialog => !dialog.classList.contains('hidden'));
    if (active !== this.activeDialog) {
      this.activeDialog = active;
      if (active === challengeModal) document.getElementById('challenge-title').focus();
      else if (active) this.dialogControls(active)[0]?.focus();
    }
  }

  challengeRecord(record) {
    return window.i18n.t('challenge.record')
      .replace('{before}', record.tutoringBefore ?? '—').replace('{after}', record.tutoringAfter ?? '—');
  }

  renderChallenge(challenge, legalIds) {
    const t = key => window.i18n.t('challenge.' + key);
    document.getElementById('challenge-title').textContent = t('title');
    document.getElementById('challenge-quote').textContent = t('quote');
    const language = document.getElementById('challenge-lang');
    const isEnglish = window.i18n.locale === 'en';
    language.textContent = isEnglish ? '中文' : 'EN';
    language.lang = isEnglish ? 'zh-CN' : 'en';
    const record = document.getElementById('challenge-record');
    record.classList.toggle('hidden', !challenge.record);
    record.textContent = challenge.record ? this.challengeRecord(challenge.record) : '';
    const draft = document.getElementById('challenge-draft');
    draft.replaceChildren(...['claim','evidence','reasoning'].flatMap(part => {
      const label = document.createElement('strong');
      const value = document.createElement('span');
      label.textContent = window.i18n.t('types.' + part);
      value.textContent = part === 'reasoning' && challenge.result ? t(challenge.choice) : t('draft.' + part);
      return [label, value];
    }));
    document.getElementById('challenge-prompt').textContent = t(challenge.result ?? (!challenge.record
      ? challenge.askedAboutBus ? 'busFeedback' : 'ask'
      : challenge.attempts.length ? 'retry' : 'revise'));
    const choices = [...legalIds].map(id => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.gaAction = id;
      button.textContent = t(id);
      if (id.startsWith('challenge-question-') ||
          ['challenge-start-proof','challenge-record-caution','challenge-tutoring-proof'].includes(id)) {
        button.className = 'secondary';
        if (challenge.record) {
          button.classList.add('revision-option');
          button.setAttribute('aria-pressed', String(challenge.choice === id));
        }
      }
      if (id === 'challenge-skip') button.className = 'secondary';
      return button;
    });
    document.getElementById('challenge-actions').replaceChildren(...choices);
  }

  renderMotion(S) {
    const locale = window.i18n.locale;
    const t = (key) => window.i18n.t(key);
    const select = document.getElementById('motion-select');
    const rules = window.GAME_RULES;
    const zh = locale === 'zh-CN';
    if (select.dataset.locale !== locale) {
      select.replaceChildren(...rules.motionIds().map(topic => {
        const option = document.createElement('option');
        option.value = topic;
        const motion = rules.motion(topic);
        option.textContent = zh ? motion.zh : motion.en;
        return option;
      }));
      select.dataset.locale = locale;
    }
    select.value = S.motionTopic;
    select.disabled = !this.G.legalActions().some(({ id }) => id.startsWith('select-motion-'));
    select.classList.toggle('hidden', select.disabled);
    document.getElementById('motion-select-label').classList.toggle('hidden', select.disabled);
    const motion = rules.motion(S.motionTopic);
    document.getElementById('motion-title').innerText = t('motion');
    document.getElementById('motion-select-label').innerText = t('chooseMotion');
    document.getElementById('motion-for-label').innerText = t('motionFor');
    document.getElementById('motion-against-label').innerText = t('motionAgainst');
    document.getElementById('motion-for-text').innerText = zh ? motion.zh : motion.en;
    document.getElementById('motion-against-text').innerText = motion.against[zh ? 1 : 0];
  }

  renderHistory(history) {
    const locale = window.i18n.locale;
    const key = locale + ':' + history.length;
    if (this.historyKey === key) return;
    this.historyKey = key;
    const zh = locale === 'zh-CN';
    const t = (name) => window.i18n.t(name);
    const list = document.getElementById('round-history-list');
    const makeCER = (parts) => {
      const dl = document.createElement('dl');
      dl.className = 'opponent-cer';
      for (const [part, value] of parts) {
        const dt = document.createElement('dt');
        dt.textContent = t('types.' + part);
        const dd = document.createElement('dd');
        dd.textContent = value || t('historyMissing');
        dl.append(dt, dd);
      }
      return dl;
    };
    list.replaceChildren(...history.map(entry => {
      const item = document.createElement('li');
      item.className = 'history-round';
      const title = document.createElement('h3');
      const motion = window.GAME_RULES.motion(entry.topic);
      title.textContent = t('round') + ' ' + entry.round + ': ' + (zh ? motion.zh : motion.en);
      item.append(title);
      const player = document.createElement('strong');
      player.textContent = t('motionFor');
      item.append(player);
      if (entry.player.passed) {
        const p = document.createElement('p');
        p.textContent = t('historyPassed');
        item.append(p);
      } else {
        item.append(makeCER(['claim','evidence','reasoning'].map(part =>
          [part, entry.player.slots[part]?.[zh ? 'textZh' : 'textEn']])));
      }
      const opponent = document.createElement('strong');
      opponent.textContent = t('motionAgainst');
      const reply = entry.opponent;
      item.append(opponent, makeCER([['claim', reply.claim[zh ? 1 : 0]],
        ['evidence', reply.evidence[zh ? 1 : 0]], ['reasoning', zh ? reply.textZh : reply.textEn]]));
      if (entry.challenge?.record) {
        const challenge = entry.challenge;
        const subtitle = document.createElement('h4');
        subtitle.textContent = t('challenge.title');
        const record = document.createElement('p');
        record.textContent = this.challengeRecord(challenge.record);
        const original = document.createElement('strong');
        original.textContent = t('challenge.original');
        const parts = ['claim','evidence','reasoning'];
        item.append(subtitle, record, original, makeCER(parts.map(part => [part, t('challenge.draft.' + part)])));
        if (challenge.attempts.length) {
          const revised = document.createElement('strong');
          revised.textContent = t('challenge.revised');
          item.append(revised, makeCER(parts.map(part => [part, t('challenge.' + (part === 'reasoning'
            ? challenge.attempts.at(-1) : 'draft.' + part))])));
        }
      }
      return item;
    }));
    document.getElementById('final-history-list').replaceChildren(...Array.from(list.children, item => item.cloneNode(true)));
    document.getElementById('round-history-title').innerText = t('history');
    document.getElementById('final-history-title').innerText = t('history');
    document.getElementById('round-history-empty').innerText = t('historyEmpty');
    document.getElementById('round-history-empty').classList.toggle('hidden', history.length > 0);
    if (!history.length) {
      document.getElementById('round-history').open = false;
      document.getElementById('final-history').open = false;
    }
  }

  renderVerdict(result) {
    const t = (key) => window.i18n.t(key);
    document.getElementById('gameover-title').innerText = t(result.won ? 'victory' : 'defeat');
    document.getElementById('gameover-text').innerText = t('verdictScores')
      .replace('{score}', result.score).replace('{opponent}', result.opponent).replace('{target}', result.target);

    const checks = [
      t(result.hasValidCER ? 'verdictHasCER' : 'verdictNoCER'),
      result.shortfall
        ? t(result.shortfall === 1 ? 'verdictShortOne' : 'verdictShort').replace('{points}', result.shortfall)
        : t('verdictTargetMet'),
      t('verdictComparison.' + result.comparison)
    ];
    const items = checks.map(check => {
      const li = document.createElement('li');
      li.textContent = check;
      return li;
    });
    document.getElementById('gameover-reasons').replaceChildren(...items);
  }

  renderReview(review, regionId, titleId, listId) {
    const region = document.getElementById(regionId);
    const list = document.getElementById(listId);
    region.classList.toggle('hidden', !review);
    list.replaceChildren();
    if (!review) return;
    const t = (key) => window.i18n.t(key);
    let summary = review.accepted ? t('judgeAccepted').replace('{points}', review.points) : t('judgeRejected');
    if (review.rebuttalBonus) summary += ' ' + t('judgeRebuttal').replace('{points}', review.rebuttalBonus);
    document.getElementById(titleId).innerText = t('judgeRound').replace('{round}', review.round) + ': ' + summary;
    for (const judge of review.judges) {
      const li = document.createElement('li');
      li.dataset.judge = judge.id;
      li.dataset.pass = String(judge.pass);
      const label = document.createElement('strong');
      label.innerText = t('judgeRole.' + judge.id) + ' · ' + judge.points + '/' + judge.max;
      const reason = document.createElement('span');
      reason.innerText = t('judgeReason.' + judge.reason);
      li.append(label, reason);
      list.append(li);
    }
  }

  renderGuides() {
    const locale = window.i18n.locale;
    if (this.guideLocale === locale) return;
    this.guideLocale = locale;
    const t = key => window.i18n.t(key);
    document.getElementById('how-to-play-title').textContent = t('help.playTitle');
    document.getElementById('how-to-play-steps').replaceChildren(...['motion','build','reply'].map(key => {
      const item = document.createElement('li');
      item.textContent = t('help.' + key);
      return item;
    }));
    document.getElementById('fallacy-guide-title').textContent = t('help.fallacyTitle');
    document.getElementById('fallacy-guide-rows').replaceChildren(...[
      ['strawman','counterStrawman'], ['slippery','counterSlippery'], ['adHominem','counterAdHominem'], ['none','counterNone']
    ].flatMap(([type,label]) => {
      const name = document.createElement('dt');
      const definition = document.createElement('dd');
      name.textContent = t(label);
      definition.textContent = t('help.guide.' + type);
      return [name,definition];
    }));
  }

  updateStaticCopy(targetScore) {
    this.renderGuides();
    const t = (k) => window.i18n.t(k);
    document.getElementById('ui-title').innerText = t('title');
    document.getElementById('ui-subtitle').innerText = t('subtitle');
    document.getElementById('ui-scenario').innerText = t('scenarioNotice');
    document.getElementById('ui-goal').innerText = t('goalLine').replace('{target}', targetScore);
    document.getElementById('ui-round-label').innerText = t('round');
    document.getElementById('ui-player-score').innerText = t('playerScore');
    document.getElementById('ui-opponent-score').innerText = t('opponentScore');
    document.getElementById('ui-builder-title').innerText = t('argumentBuilder');
    document.getElementById('btn-submit-text').innerText = t('submitArgument');
    document.getElementById('btn-clear-text').innerText = t('clearSlot');
    document.getElementById('modal-fallacy-title').innerText = t('opponentTitle');
    document.getElementById('opponent-claim-label').innerText = t('types.claim');
    document.getElementById('opponent-evidence-label').innerText = t('types.evidence');
    document.getElementById('opponent-reasoning-label').innerText = t('types.reasoning');
    document.getElementById('btn-hear-opponent').innerText = t('opponentHear');
    document.getElementById('btn-end-round').innerText = t('continue');
    document.getElementById('btn-counter-none').innerText = t('counterNone');
    document.getElementById('btn-strawman-text').innerText = t('counterStrawman');
    document.getElementById('btn-slippery-text').innerText = t('counterSlippery');
    document.getElementById('btn-adhominem-text').innerText = t('counterAdHominem');
    document.getElementById('btn-ignore-text').innerText = t('ignoreButton');
    document.getElementById('btn-pass-text').innerText = t('pass');
    document.getElementById('btn-restart').innerText = t('restart');
    document.getElementById('lang').innerText = window.i18n.locale === 'en' ? '中文' : 'EN';
  }

  renderSlots(slots) {
    const renderSlot = (slotName, elId, key) => {
      const el = document.getElementById(elId);
      const card = slots[slotName];
      if (card) {
        const text = window.i18n.locale === 'zh-CN' ? card.textZh : card.textEn;
        el.innerHTML = `<div style="font-size:1rem; color:#ffd700; font-weight:700;">[${window.i18n.t('types.' + card.type)}]</div><div class="card-text">${text}</div>`;
        el.style.borderColor = '#ffd700';
      } else {
        el.innerHTML = `<span>${window.i18n.t(key)}</span>`;
        el.style.borderColor = 'rgba(255, 215, 0, 0.45)';
      }
    };
    renderSlot('claim', 'slot-claim', 'claimSlot');
    renderSlot('evidence', 'slot-evidence', 'evidenceSlot');
    renderSlot('reasoning', 'slot-reasoning', 'reasoningSlot');
  }

  getCardIconSvg(card) {
    const topic = Number(card.id.slice(1));
    if (topic === 1) {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4ecca3" d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-1 9H9V9h10v2zm-4 4H9v-2h6v2zm4-8H9V5h10v2z"/></svg>';
    }
    if (topic === 2) {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#38bdf8" d="M21 6H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-10 7H8v3H6v-3H3v-2h3V8h2v3h3v2zm4.5 2c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm4-3c-.83 0-1.5-.67-1.5-1.5S18.67 9 19.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fb923c" d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>';
  }

  renderHand(hand, S) {
    const container = document.getElementById('player-hand');
    container.innerHTML = '';
    const legalIds = new Set((this.G?.legalActions() || []).map((a) => a.id));

    const stage = ['claim', 'evidence', 'reasoning'].find(type => !S.slots[type]);
    const t = key => window.i18n.t('handStep.' + key);
    const visibleCards = (hand || []).filter(card =>
      card.topic === S.motionTopic && card.type === stage && legalIds.has(card.actionId));
    document.getElementById('ui-hand-title').innerText = t(stage ?? 'ready');

    visibleCards.forEach((card) => {
      const actionId = card.actionId;

      const wrap = document.createElement('div');
      wrap.className = 'card-wrap';

      if (actionId === this.G?.legalActions()[0]?.id && card.type === 'claim' && S.turn === 0 && !S.slots.claim) {
        const prompt = document.createElement('div');
        prompt.className = 'prompt-badge';
        prompt.setAttribute('data-ga-prompt', actionId);
        prompt.innerText = window.i18n.t('promptFirst');
        wrap.appendChild(prompt);
      }

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `card ${card.type}`;
      const text = window.i18n.locale === 'zh-CN' ? card.textZh : card.textEn;
      const typeLabel = window.i18n.t(`types.${card.type}`);
      el.setAttribute('aria-label', `${typeLabel}: ${text}`);

      if (actionId) {
        el.setAttribute('data-ga-action', actionId);
        el.disabled = !legalIds.has(actionId);
      }

      el.innerHTML = `
        <div class="card-header-row">
          <span class="card-badge">${this.getCardIconSvg(card)}<span>${typeLabel}</span></span>
        </div>
        <div class="card-text">${text}</div>
      `;

      el.onclick = (event) => {
        if (actionId && !el.disabled) {
          window.audio?.playCardPlay();
          this.triggerPulse('#ffd700', actionId);
          this.G?.step(actionId);
          this.syncFromState();
          if (event.detail === 0 && !this.activeDialog) this.focusNextCard();
        }
      };

      wrap.appendChild(el);
      container.appendChild(wrap);
    });
  }
}

window.onload = () => {
  window.game = new DebateGame();
  window.game.init();
};
