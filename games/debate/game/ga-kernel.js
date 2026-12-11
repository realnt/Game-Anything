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
      {"id": "c5", "type": "claim", "topic": 5, "textEn": "Pilot keeping phones in lockers during lessons, with the school office relaying urgent messages.", "textZh": "试行上课时把手机放在储物柜里，紧急消息由校办公室转达。"},
      {"id": "c6", "type": "claim", "topic": 6, "textEn": "Pilot allowing AI hints, but not AI-written answers, for designated homework.", "textZh": "在指定的家庭作业中试行允许 AI 提示，但不允许 AI 代写答案。"},
      {"id": "c7", "type": "claim", "topic": 7, "textEn": "Test a rule that no required homework is due or assigned for the weekend.", "textZh": "试行周末不布置必做作业，也不把必做作业的截止时间安排在周末。"},
      {"id": "c8", "type": "claim", "topic": 8, "textEn": "Allow a basic dress code instead of requiring one official uniform kit every day.", "textZh": "允许基本着装规范，不要求学生每天穿同一套指定校服。"},
      {"id": "c9", "type": "claim", "topic": 9, "textEn": "Give group projects a shared grade for the final product and an individual grade for each student’s work.", "textZh": "小组作品计共同分，每名学生自己的工作另计个人分。"}
    ],
    evidence: [
      {"id": "e1", "type": "evidence", "topic": 1, "textEn": "In a fictional trial, the class using the 45-minute cap reported less fatigue than before the trial. Its average quiz score stayed the same.", "textZh": "在一次虚构试点中，实行 45 分钟上限的班级报告说，他们比试点前更少感到疲劳，小测平均分保持不变。", "quality": "direct"},
      {"id": "e2", "type": "evidence", "topic": 2, "textEn": "In the class simulation, students assigned the game warm-up solved more spatial puzzles than those assigned a word warm-up.", "textZh": "在课堂模拟情境中，分到游戏热身组的学生比文字热身组解出了更多空间谜题。", "quality": "direct"},
      {"id": "e3", "type": "evidence", "topic": 3, "textEn": "In the trial scenario, the class starting an hour later averaged 40 more minutes of sleep than the matched comparison class.", "textZh": "在模拟试点中，晚一小时上课的班级比条件相近的对照班平均多睡了 40 分钟。", "quality": "direct"},
      {"id": "e4", "type": "evidence", "topic": 4, "textEn": "In the library simulation, quiet-zone users reported fewer interruptions while the group area remained in use.", "textZh": "在图书馆模拟情境中，安静区使用者报告受到的干扰更少，小组区也仍有人使用。", "quality": "direct"},
      {"id": "e5", "type": "evidence", "topic": 1, "textEn": "In a fictional class survey, 14 of 20 students said they felt tired after doing more than 45 minutes of homework.", "textZh": "在一次虚构的班级调查中，20 名学生里有 14 人说，做超过 45 分钟的作业后会感到疲劳。", "quality": "weak", "feedback": "evidenceCapNotTested"},
      {"id": "e6", "type": "evidence", "topic": 2, "textEn": "A poll found that most of the class likes video games. It did not test puzzle performance.", "textZh": "投票显示班上大多数人喜欢电子游戏，但没有测试解题表现。", "quality": "weak"},
      {"id": "e7", "type": "evidence", "topic": 3, "textEn": "A student likes the idea of a later start but did not track their sleep.", "textZh": "一名学生喜欢晚一点上学，但没有记录自己的睡眠时间。", "quality": "weak"},
      {"id": "e8", "type": "evidence", "topic": 4, "textEn": "A poster says quiet is important. It does not compare spaces or interruptions.", "textZh": "一张海报说安静很重要，但没比较不同区域或被打扰的情况。", "quality": "weak"},
      {"id": "e9", "type": "evidence", "topic": 1, "textEn": "In a simulated test of a science project that usually took more than 45 minutes at a stretch, the group left its equipment set up overnight. It finished on time in two homework sessions, each no longer than 45 minutes.", "textZh": "在一次模拟测试中，小组把一个通常需要连续做超过 45 分钟的科学项目分成两次完成。器材装好后保留到第二天，每次用时不超过 45 分钟，最后按时交付。", "quality": "direct", "rebuttal": true},
      {"id": "e10", "type": "evidence", "topic": 2, "textEn": "In three simulated sessions with a five-minute timer, the game warm-up ended on time every time. Each class kept all 20 minutes of puzzle practice.", "textZh": "在三次设有五分钟计时的模拟课中，游戏热身每次都准时结束。每节课都保留了完整的 20 分钟谜题练习时间。", "quality": "direct", "rebuttal": true},
      {"id": "e11", "type": "evidence", "topic": 3, "textEn": "In the simulated pilot, the transportation team shifted the affected bus route by one hour without canceling any stops.", "textZh": "模拟试点中，交通团队将受影响的校车线路推迟一小时，没有取消任何站点。", "quality": "direct", "rebuttal": true},
      {"id": "e12", "type": "evidence", "topic": 4, "textEn": "In matched simulated peak periods, staff counted 24 usable seats before the change and 24 usable seats with the proposed quiet-zone layout. The count excluded blocked seats in both layouts.", "textZh": "在条件相近的模拟高峰时段，工作人员发现调整前有 24 个可用座位，拟议的安静区布局也有 24 个可用座位。两种布局的统计都排除了受阻、无法使用的座位。", "quality": "direct", "rebuttal": true},
      {"id": "e13", "type": "evidence", "topic": 5, "textEn": "In a fictional pilot, a class using lockers averaged two phone-related interruptions per lesson, compared with six before the pilot.", "textZh": "在一次虚构试点中，采用存柜规则的班级每节课平均有两次手机干扰，试点前为六次。", "quality": "direct"},
      {"id": "e14", "type": "evidence", "topic": 5, "textEn": "Most students surveyed said they like their phones. The survey did not count classroom interruptions.", "textZh": "受访学生大多说自己喜欢手机。这项调查没有统计课堂干扰次数。", "quality": "weak"},
      {"id": "e15", "type": "evidence", "topic": 5, "textEn": "In the same pilot, office staff reached the affected students within five minutes in all four urgent family messages logged.", "textZh": "在同一次试点中，校办公室记录了四条家长紧急消息，每次都在五分钟内联系到了相关学生。", "quality": "direct", "rebuttal": true},
      {"id": "e16", "type": "evidence", "topic": 6, "textEn": "In a fictional trial, 18 of 24 students using hint-only tools solved a similar problem on their own the next day; 13 of 24 in the comparison class did.", "textZh": "在一次虚构试验中，使用仅提示工具的 24 名学生中，18 人第二天独立解出一道类似题；对照班的 24 人中有 13 人解出。", "quality": "direct"},
      {"id": "e17", "type": "evidence", "topic": 6, "textEn": "A poll found that students liked fast AI responses. It did not test independent work.", "textZh": "调查发现学生喜欢 AI 回复快，但没有测试他们能否独立完成作业。", "quality": "weak"},
      {"id": "e18", "type": "evidence", "topic": 6, "textEn": "In the simulated pilot, explanation checks detected all three copied answers that teachers had planted. The checks did not cover untested assignments.", "textZh": "在模拟试点中，解释题的检查发现了教师预先放入的三份照抄答案，但没有覆盖其他未经检查的作业。", "quality": "direct", "rebuttal": true},
      {"id": "e19", "type": "evidence", "topic": 7, "textEn": "In a simulated month, a class with homework-free weekends reported less Monday fatigue, while its weekly quiz average stayed the same.", "textZh": "在一个月的模拟情境中，周末无必做作业的班级报告周一疲劳更少，每周小测平均分保持不变。", "quality": "direct"},
      {"id": "e20", "type": "evidence", "topic": 7, "textEn": "Two parents said weekends felt busy. Neither tracked fatigue, quiz scores, or homework time.", "textZh": "两名家长说周末很忙，但没有记录疲劳程度、小测成绩或作业用时。", "quality": "weak"},
      {"id": "e21", "type": "evidence", "topic": 7, "textEn": "In the same simulation, a Friday deadline and school study period let all eight students who needed extra time finish before the weekend.", "textZh": "在同一模拟情境中，周五截止并安排校内自习，让八名需要额外时间的学生都在周末前完成了作业。", "quality": "direct", "rebuttal": true},
      {"id": "e22", "type": "evidence", "topic": 8, "textEn": "In a fictional school price comparison, a replacement set that met the basic dress code cost 90 yuan; the required official kit cost 260 yuan.", "textZh": "在一次虚构的校内价格比较中，换购一套符合基本着装规范的衣服要 90 元，指定校服套装要 260 元。", "quality": "direct"},
      {"id": "e23", "type": "evidence", "topic": 8, "textEn": "Most students in one class voted for their favorite colors. The poll did not compare costs or enforcement.", "textZh": "一个班的大多数学生投票选了喜欢的颜色，但没有比较费用或执行难度。", "quality": "weak"},
      {"id": "e24", "type": "evidence", "topic": 8, "textEn": "In a two-week simulated trial with a one-page dress guide, staff logged four dress-code disagreements, the same number as in the prior two weeks under uniforms.", "textZh": "在配有一页着装指南的两周模拟试点中，工作人员记录了四次着装争议，与上一段实行校服的两周相同。", "quality": "direct", "rebuttal": true},
      {"id": "e25", "type": "evidence", "topic": 9, "textEn": "In a fictional grading exercise, one group’s version history showed that one member completed six sections and another completed one, yet both received the same final product grade.", "textZh": "在一次虚构的评分练习中，一组的版本记录显示，一名成员完成了六个部分，另一名只完成一个，但两人的最终作品得分相同。", "quality": "direct"},
      {"id": "e26", "type": "evidence", "topic": 9, "textEn": "Most students said they enjoy working with friends. The survey did not track contributions or grade fairness.", "textZh": "大多数学生说喜欢和朋友合作，但调查没有记录实际贡献或评分是否公平。", "quality": "weak"},
      {"id": "e27", "type": "evidence", "topic": 9, "textEn": "In a simulated trial with split grades, four of five groups met the joint peer-review deadline, the same as when grades were entirely shared.", "textZh": "在采用拆分评分的模拟试点中，五组里有四组按时完成共同的互评环节，与全部采用共同分时相同。", "quality": "direct", "rebuttal": true}
    ],
    reasoning: [
      {"id": "r1", "type": "reasoning", "topic": 1, "textEn": "The trial suggests a cap could reduce fatigue without hurting these quiz results, so it is worth testing here.", "textZh": "试点表明时长上限可能减轻疲劳，又不影响这次小测成绩，所以值得在本校试行。"},
      {"id": "r2", "type": "reasoning", "topic": 2, "textEn": "The comparison supports trying the warm-up for this kind of puzzle, not claiming that games improve every skill.", "textZh": "这组对照支持在这类谜题前试用游戏热身，但不能证明游戏能提高所有能力。"},
      {"id": "r3", "type": "reasoning", "topic": 3, "textEn": "The comparison suggests the extra morning time may improve sleep; a trial here can test whether that benefit repeats.", "textZh": "这组对照表明早上多出的时间可能改善睡眠；本校可试点验证这一收益。"},
      {"id": "r4", "type": "reasoning", "topic": 4, "textEn": "The simulated result supports separating quiet and group activities rather than banning group work everywhere.", "textZh": "模拟结果支持将安静学习与小组活动分区，而不是全馆禁止小组学习。"},
      {"id": "r5", "type": "reasoning", "topic": 1, "textEn": "Keeping the setup intact let the group pause without redoing its work. This project could meet a strict daily cap without one uninterrupted block.", "textZh": "保留已装好的器材，让小组可以暂停而不用返工。这个项目不必连续做完，也能遵守严格的每日限时。", "rebuttal": true},
      {"id": "r6", "type": "reasoning", "topic": 2, "textEn": "The earlier warm-up overran. None of the three timed sessions overran. That supports trying the timed format while keeping all the practice time.", "textZh": "先前的热身曾经超时。这三次计时热身都没有超时。这支持在不缩短练习时间的前提下，试行计时版热身。", "rebuttal": true},
      {"id": "r7", "type": "reasoning", "topic": 3, "textEn": "The route did need a new timetable, but the pilot kept every stop. It shows service coverage can be preserved, not that the change is free or disruption-free.", "textZh": "这条线路确实需要调整时刻，但试点保留了所有站点。这说明可以维持服务覆盖，不代表调整没有成本或不会造成不便。", "rebuttal": true},
      {"id": "r8", "type": "reasoning", "topic": 4, "textEn": "Usable seating was unchanged at simulated peak time under the proposed layout. That answers Riley’s seating concern for this comparison, not for every quiet-zone design.", "textZh": "拟议布局在模拟高峰时段没有减少可用座位。这回应了陈睿对本次布局比较的担忧，但不代表所有安静区设计都不会减少座位。", "rebuttal": true},
      {"id": "r9", "type": "reasoning", "topic": 5, "textEn": "Fewer recorded interruptions support trying lockers during lessons. This comparison alone does not prove lockers caused the decrease.", "textZh": "记录到的干扰更少，支持试行上课存柜。这组比较本身不能证明干扰减少是存柜造成的。"},
      {"id": "r10", "type": "reasoning", "topic": 5, "textEn": "The office route handled the urgent messages logged in the pilot. That supports retaining it as an exception, not promising every message will be immediate.", "textZh": "办公室渠道处理了试点记录中的紧急消息。这支持保留该例外渠道，但不保证每条消息都能立即送达。", "rebuttal": true},
      {"id": "r11", "type": "reasoning", "topic": 6, "textEn": "The follow-up measured independent solving, not just submitted work. This supports trying hint-only help for this type of problem.", "textZh": "后续测试衡量的是独立解题能力，而不只是上交的作业。这支持在这类题上试用仅提示式辅导。"},
      {"id": "r12", "type": "reasoning", "topic": 6, "textEn": "Asking students to explain their steps can catch some answer copying. The simulated check supports trying that safeguard, not treating it as foolproof.", "textZh": "要求学生解释步骤可以发现部分照抄。模拟检查支持试用这一措施，但不能把它当成万无一失的办法。", "rebuttal": true},
      {"id": "r13", "type": "reasoning", "topic": 7, "textEn": "The class reported less Monday fatigue without a lower quiz average during the trial. That supports a temporary test, not a claim about every school.", "textZh": "试行期间，该班周一疲劳减少，小测平均分未下降。这支持短期试行，但不能推广到所有学校。"},
      {"id": "r14", "type": "reasoning", "topic": 7, "textEn": "Providing study time at school gave these students another way to finish. This supports pairing the rule with a school study period.", "textZh": "校内自习给这些学生提供了另一种完成作业的办法。这支持把周末规则与校内自习配套试行。", "rebuttal": true},
      {"id": "r15", "type": "reasoning", "topic": 8, "textEn": "Buying approved basics instead of a single required kit could lower replacement costs. The comparison does not show how much every family would save.", "textZh": "购买符合规范的基本款，而不是指定套装，可能降低更换成本。这组比较不能说明每个家庭会省多少钱。"},
      {"id": "r16", "type": "reasoning", "topic": 8, "textEn": "A written guide made flexible rules clear enough not to increase logged disputes during this pilot. That supports retaining the guide in a longer trial.", "textZh": "在这个试点中，书面指南使弹性规则足够清楚，记录到的争议没有增多。这支持在更长期试点中继续使用指南。", "rebuttal": true},
      {"id": "r17", "type": "reasoning", "topic": 9, "textEn": "A product grade measures the outcome, not each person’s contribution. A separate individual grade can recognize work that the shared grade misses.", "textZh": "作品分衡量的是成果，而不是每个人的贡献。单独的个人分可以体现共同分忽略的工作。"},
      {"id": "r18", "type": "reasoning", "topic": 9, "textEn": "Keeping a shared grade held groups accountable for joint review in this trial. Separate individual marks need not remove that shared incentive.", "textZh": "保留共同分，在本次试点中仍让各组对共同互评负责。增加个人分不一定会消除这种共同动力。", "rebuttal": true}
    ],
  };

  // Authored classroom scenarios, not claims about real studies.
  const OPPONENT_REPLIES = {
    1: {
      claim: ['I oppose the trial cap: a science project may need more than 45 uninterrupted minutes for setup and cleanup.', '我反对试行作业限时：有些科学项目的准备和收尾需要连续超过 45 分钟。'],
      evidence: ['In this scenario, a science project required more than 45 minutes for setup and cleanup.', '在这个模拟情境中，一个科学项目的准备和收尾需要超过 45 分钟。'],
      sound: ['Some projects need a continuous block longer than the proposed cap, so I oppose applying it in this trial.', '有些项目必须连续完成、耗时超过上限，所以我反对在本次试行中实行这个上限。'],
      strawman: ['You want to ban all homework, so your plan would leave students with no practice.', '你想禁止所有作业，那学生就完全没有练习了。'],
      slippery_slope: ['Cap homework and soon nobody will study at all, then every student will fail.', '一限制作业时长，很快就没人学习，接着所有学生都会不及格。'],
      ad_hominem: ['Only a lazy student would want a homework cap, so it is a bad idea.', '只有懒学生才想限制作业时长，所以这个主意不好。']
    },
    2: {
      claim: ['Keep the usual warm-up: strategy games could take time away from puzzle practice.', '保留常规热身：策略游戏可能挤占谜题练习的时间。'],
      evidence: ['In this scenario, the prior game warm-up ran ten minutes over its planned time.', '在这个模拟情境中，先前的游戏热身比计划超时了十分钟。'],
      sound: ['If the overrun repeats, it cuts into puzzle practice, so I favor keeping the existing warm-up.', '如果再次超时，就会挤占谜题练习，因此我支持保留现有热身。'],
      strawman: ['Your game claim means you want games to replace every lesson.', '你的游戏热身提议等于想用游戏取代每一节课。'],
      slippery_slope: ['Play a game for ten minutes and students will end up dropping out of school.', '学生只要玩十分钟游戏，最后就会辍学。'],
      ad_hominem: ['You like games too much to have a view worth hearing.', '你太喜欢游戏，所以你的意见不值得听。']
    },
    3: {
      claim: ['Keep the current start time: a later start would disrupt the bus route.', '维持现有上学时间：推迟上学会打乱校车时刻。'],
      evidence: ['In this scenario, a later-start pilot improved sleep, but one bus route needed a new schedule.', '在这个模拟情境中，推迟到校的试点增加了睡眠时间，但一条校车线路需要改时刻。'],
      sound: ['A schedule change has transport costs, so I would keep the current start until a bus plan is ready.', '改时刻会带来交通成本，所以在校车方案就绪前，我主张维持现有时间。'],
      strawman: ['You want school to start whenever students feel like showing up.', '按照你的想法，学生想什么时候来，学校就什么时候开课。'],
      slippery_slope: ['Start one hour later and soon everyone will skip morning classes altogether.', '只要推迟一小时，最后所有人都会干脆不上早课。'],
      ad_hominem: ['You only want a later school start because you are lazy.', '你想推迟上学时间只是因为你懒。']
    },
    4: {
      claim: ['Do not create the proposed quiet zone: it could reduce usable seating at peak time.', '反对拟议的安静区方案：高峰时段可用的座位可能会减少。'],
      evidence: ['In this scenario, marked-off areas in the current layout left six seats unavailable during peak hours.', '在这个模拟情境中，以现有布局划区后，高峰时有六个座位无法使用。'],
      sound: ['That seating loss shows why I would hold off on the proposed layout until we check usable seating at peak time.', '这次减少了可用座位，所以我主张先核实拟议布局在高峰时段的可用座位数，再决定是否采用。'],
      strawman: ['Your proposal means nobody should ever be allowed to talk at school.', '你的提议等于不准任何人在学校说话。'],
      slippery_slope: ['Create a quiet zone and the library will eventually bar all students from entering.', '一设安静区，图书馆最后就会不让任何学生进门。'],
      ad_hominem: ['You dislike noise, so your library argument is not worth considering.', '你讨厌噪音，所以你的图书馆方案不值得考虑。']
    },
    5: {
      claim: ["Keep phones with students during lessons so urgent family messages can reach them.", "上课时让学生随身带着手机，以便接收家长的紧急消息。"],
      evidence: ["Before the pilot, a parent sent an urgent pickup change directly to a student’s phone.", "试点前，有家长曾直接给学生手机发消息，紧急变更接送安排。"],
      sound: ["An unexpected pickup change can be time-sensitive. I would keep direct access unless the office can relay urgent messages promptly.", "接送安排临时变动可能很紧急。除非办公室能及时转达，否则我主张保留学生直接接收的渠道。"],
      strawman: ["You want students to have no way to contact their families ever.", "你是想让学生永远没办法联系家人。"],
      slippery_slope: ["Put phones in lockers during lessons and soon the school will cut off every form of contact with families.", "上课时把手机放进储物柜，很快学校就会切断学生与家人的所有联系。"],
      ad_hominem: ["Only someone who never gets important messages would propose lockers, so the rule is wrong.", "只有从没收到过重要消息的人才会提议存柜，所以这个规定不对。"]
    },
    6: {
      claim: ["Keep a no-AI rule for homework because students can submit generated answers as their own.", "家庭作业仍应禁止使用 AI，因为学生可能把生成的答案当成自己的作业提交。"],
      evidence: ["In a fictional marking exercise, teachers could not distinguish three planted AI answers from the submissions by reading the final answer alone.", "在一次虚构的批改练习中，教师仅看最终答案，无法从提交的作业里辨认出三份预先放入的 AI 生成答案。"],
      sound: ["A correct final answer does not show who solved it. I would keep the ban unless a check can test students’ own reasoning.", "答案正确不代表题目是学生自己解的。除非能检查学生本人的推理，否则我主张保留禁令。"],
      strawman: ["You want AI to write every assignment so students never have to think.", "你想让 AI 代写所有作业，好让学生再也不用思考。"],
      slippery_slope: ["Permit a single AI hint and before long nobody at school will know how to solve a problem alone.", "只要允许一次 AI 提示，很快全校就没人会独立解题了。"],
      ad_hominem: ["Students who ask for AI hints are lazy, so a hints policy must be a bad idea.", "想要 AI 提示的学生都很懒，所以允许提示肯定是坏主意。"]
    },
    7: {
      claim: ["Keep weekend deadlines available for students who need more time to finish work.", "保留周末截止的选项，给需要更多时间的学生留出余地。"],
      evidence: ["In this fictional class, eight students previously used Saturday to finish assignments they had not completed on Friday.", "在这个虚构班级中，之前有八名学生用周六完成周五没做完的作业。"],
      sound: ["Removing the weekend option could hurt those students unless the school provides time before Friday’s deadline.", "如果学校不在周五截止前安排时间，取消周末选项可能对这些学生不利。"],
      strawman: ["You want students to never do homework on any day.", "你想让学生任何一天都不用做作业。"],
      slippery_slope: ["Remove weekend deadlines and soon students will stop doing assignments even on weekdays.", "取消周末截止，很快学生连平日的作业也不做了。"],
      ad_hominem: ["The students proposing this are irresponsible, so there is nothing worth considering.", "提出这项建议的学生不负责任，所以这个提议不值得考虑。"]
    },
    8: {
      claim: ["Keep an official uniform because a single standard is easier for staff to apply consistently.", "保留指定校服，因为统一标准更便于工作人员一致地执行。"],
      evidence: ["In a fictional school meeting, staff described past disputes about whether several kinds of shoes met an unwritten dress code.", "在一次虚构的校务会议中，工作人员提到，过去曾因几种鞋是否符合不成文的着装规则而发生争议。"],
      sound: ["Ambiguous standards leave room for inconsistent decisions. I would keep uniforms until a written alternative proves clear in practice.", "模糊的标准可能让不同的人作出不一致的判定。在书面替代方案实际证明足够清楚之前，我主张保留校服。"],
      strawman: ["You want the school to have no dress rules at all.", "你是想让学校彻底取消所有着装规范。"],
      slippery_slope: ["Allow basic clothes instead of an official kit and soon no one will follow any school rule.", "允许基本款替代指定校服，很快就没人遵守任何校规了。"],
      ad_hominem: ["Anyone against uniforms just wants to show off, so their proposal is worthless.", "反对校服的人只想炫耀，所以他们的提议毫无价值。"]
    },
    9: {
      claim: ["Keep the same grade for all group members to reward cooperation rather than separate pieces of work.", "小组成员继续同分，以奖励合作而不是各自完成的部分。"],
      evidence: ["In a fictional project, groups had to review one another’s sections before they could submit one shared report.", "在一个虚构的项目中，各组必须相互审阅各成员写的部分，才能提交同一份报告。"],
      sound: ["One shared outcome gives students a reason to help each other. I would keep a joint grade unless an alternative preserves that incentive.", "共同成果给学生一个相互帮助的理由。除非替代办法能保留这种动力，否则我主张继续给共同分。"],
      strawman: ["You want students to work alone and never collaborate.", "你想让学生独自完成所有作业，再也不合作。"],
      slippery_slope: ["Grade one student’s work separately and soon students will refuse to help anyone in any class.", "只要给某名学生的工作单独打分，很快学生在哪门课上都不愿帮助别人。"],
      ad_hominem: ["Students who want individual marks are selfish, so their grading plan is wrong.", "想要个人分的学生都很自私，所以他们的评分方案不对。"]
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
        if (S.motionTopic !== 3 || S.challengeUsed || !S.playerTurn?.review?.accepted) return nextRound();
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
          challenge.record = { tutoringBefore: 0, tutoringAfter: 2 };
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
    motionIds() { return CARDS.claims.map(card => card.topic); },
    motion(topic) {
      const claim = CARDS.claims.find(card => card.topic === topic);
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
