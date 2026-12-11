// Pure rules for both the browser and Game-Anything harness.
(() => {
  const levels = window.DEBATE_LEVELS.levels;
  const current = S => levels[S.level]?.steps[S.step];
  const status = S => S.level === levels.length ? 'won' : 'playing';
  const rules = {
    init() {
      return {level:0, step:0, choice:null, review:null, completed:[], selectedEvidence:null};
    },
    actions(S) {
      if (status(S) === 'won') return [];
      if (S.review === 'wrong') return [{id:'retry'}];
      if (S.review === 'right') return [{id:'advance'}];
      return current(S).choices.map(choice => ({id:'choose-' + choice.id}))
        .concat(S.choice ? [{id:'check'}] : []);
    },
    apply(S, {id}) {
      if (id.startsWith('choose-')) S.choice = id.slice(7);
      else if (id === 'check') S.review = S.choice === current(S).answer ? 'right' : 'wrong';
      else if (id === 'retry') {
        S.choice = null;
        S.review = null;
      } else if (id === 'advance') {
        const level = levels[S.level];
        if (current(S).id === 'project-evidence') S.selectedEvidence = S.choice;
        S.step++;
        if (S.step === level.steps.length) {
          S.completed.push(level.id);
          S.level++;
          S.step = 0;
        }
        S.choice = null;
        S.review = null;
      }
    },
    status,
    progress: S => S.completed.length / levels.length,
    phase: S => current(S)?.id ?? 'case-complete',
    tags: (S,{id}) => id === 'check' ? [S.choice === current(S).answer ? 'K1:follow' : 'K1:violate'] : [],
    env: {
      observe(S) {
        const step = current(S);
        return {
          phase: rules.phase(S), review: S.review ?? 'unsubmitted',
          question: step?.question[0] ?? '',
          choices: step?.choices.map(c => ({id:c.id, text:c.text[0]})) ?? [],
          selected: S.choice ?? '',
          cleared: S.completed.length
        };
      },
      task: descriptor => ({ difficulty: descriptor?.difficulty ?? 2 }),
      setup() {},
      verify: S => ({success: status(S) === 'won', outcome: status(S) === 'won' ? 'won' : 'lost', score: S.completed.length}),
      counterfactual: S => [{...S, _rng:(S._rng ^ 0x5bd1e995) >>> 0}]
    }
  };
  window.GAME_RULES = rules;
  const {api} = window.GAKernel(rules);
  api.reset(1);
  window.__GA__ = api;
  window.__GA_READY__ = true;
})();
