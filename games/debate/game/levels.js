(() => {
  const content = window.DEBATE_LEVELS;
  const game = window.__GA__;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  let locale = params.get('lang') ?? (navigator.language.startsWith('zh') ? 'zh-CN' : 'en');
  if (locale !== 'en' && locale !== 'zh-CN') locale = 'en';
  const localized = pair => pair[locale === 'en' ? 0 : 1];
  const text = (id, value) => { $(id).textContent = value; };
  const action = $('action');
  function renderCorrections(id, corrections, copy) {
    const el = $(id);
    el.hidden = !corrections.length;
    el.replaceChildren();
    if (!corrections.length) return;
    const heading = document.createElement('h3');
    heading.textContent = copy.corrections;
    el.append(heading);
    for (const correction of corrections) {
      const level = content.levels.find(l => l.id === correction.level);
      const step = level.steps.find(s => s.id === correction.step);
      const comparison = document.createElement('dl');
      for (const [label, value] of [[copy.original,level.opponent],[copy.revised,step.press.revised]]) {
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = label;
        dd.textContent = localized(value);
        row.append(dt,dd);
        comparison.append(row);
      }
      el.append(comparison);
    }
  }
  function render(event, trigger) {
    const copy = content.base[locale];
    const state = game.state();
    const level = content.levels[state.level];
    const stage = level?.steps[state.step];
    const langZH = locale === 'zh-CN';
    document.documentElement.lang = locale;
    document.title = copy.title + ' | ' + copy.caseTitle;
    text('brand',copy.title);
    text('language',langZH ? 'English' : '中文');
    $('language').lang = langZH ? 'en' : 'zh-CN';
    text('fictional',copy.fictional);
    text('case-title',copy.caseTitle);
    $('progress').setAttribute('aria-label', langZH ? '通关进度' : 'Case progress');
    $('progress').replaceChildren(...content.levels.map((entry, i) => {
      const li = document.createElement('li');
      const complete = i < state.level;
      li.className = complete ? 'done' : i === state.level ? 'active' : 'pending';
      if (i === state.level) li.setAttribute('aria-current','step');
      li.textContent = (complete ? '✓ ' : '') + (langZH ? '第 ' + (i+1) + ' 关' : 'Level ' + (i+1));
      return li;
    }));
    $('activity').hidden = !level;
    $('result').hidden = !!level;
    if (!level) {
      text('result-title',copy.complete);
      text('result-text',copy.result);
      text('replay',copy.replay);
      text('fallacy-practice',langZH ? '继续：找出论证漏洞' : 'Continue: spot the flaw');
      $('fallacy-practice').href = 'fallacies.html?lang=' + locale;
      renderCorrections('result-corrections',state.corrections,copy);
      if (event === 'step') $('result-title').focus();
      return;
    }
    text('level-title',localized(level.title));
    text('claim-label',copy.claimLabel);
    text('claim',copy.claim);
    text('opponent-label',copy.opponentLabel);
    text('opponent',level.opponent ? localized(level.opponent) : copy.opponent);
    const needsPress = !!stage.press && !state.pressed;
    text('question',localized(needsPress ? stage.press.prompt : stage.question));
    const citation = $('pressed-record');
    citation.hidden = !stage.press || !state.pressed;
    citation.replaceChildren();
    if (!citation.hidden) {
      const heading = document.createElement('strong');
      heading.textContent = localized(stage.press.recordLabel);
      const body = document.createElement('p');
      body.textContent = localized(stage.press.record);
      citation.append(heading,body);
    }
    renderCorrections('current-corrections',state.corrections,copy);
    const record = state.selectedEvidence ? level.steps[0].choices.find(c => c.id === state.selectedEvidence) : null;
    $('selected-record').hidden = !record;
    text('selected-record',record ? copy.recordLabel + '：' + localized(record.text) : '');
    const choices = (needsPress ? [] : stage.choices).map((choice,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice';
      button.dataset.gaAction = 'choose-' + choice.id;
      if (state.level === 0 && i === 0) button.dataset.gaPrompt = button.dataset.gaAction;
      button.setAttribute('aria-pressed',String(state.choice === choice.id));
      button.disabled = !!state.review;
      const label = document.createElement('strong');
      label.textContent = 'ABC'[i] + '  ' + localized(choice.label);
      const description = document.createElement('span');
      description.textContent = localized(choice.text);
      button.append(label,description);
      button.addEventListener('click', () => game.step(button.dataset.gaAction));
      return button;
    });
    $('choices').replaceChildren(...choices);
    const feedback = $('feedback');
    feedback.hidden = !state.review;
    feedback.replaceChildren();
    feedback.className = 'feedback ' + (state.review ?? '');
    if (state.review) {
      const heading = document.createElement('strong');
      const closingStep = state.step === level.steps.length - 1;
      heading.textContent = state.review === 'wrong' ? copy.notYet
        : closingStep ? copy.cleared : (langZH ? '选对了' : 'That record fits');
      const reason = document.createElement('p');
      reason.textContent = localized(stage.choices.find(c => c.id === state.choice).feedback);
      feedback.append(heading,reason);
    }
    const selected = $('selected-choice');
    selected.hidden = !state.choice || !!state.review;
    if (state.choice) {
      const label = localized(stage.choices.find(c => c.id === state.choice).label);
      selected.textContent = langZH ? '已选：' + label : label + ' selected';
      selected.dataset.gaConfirmed = 'choose-' + state.choice;
    }
    const buttonId = needsPress ? 'press' : !state.review ? 'check' : state.review === 'wrong' ? 'retry' : 'advance';
    action.dataset.gaAction = buttonId;
    action.disabled = !game.legalActions().some(a => a.id === buttonId);
    const lastStep = state.step === level.steps.length - 1;
    action.textContent = buttonId === 'press' ? copy.press : buttonId === 'check' ? (stage.press ? copy.present : copy.check) : buttonId === 'retry' ? copy.retry
      : !lastStep ? (langZH ? '选择推理' : 'Choose reasoning') : state.level === content.levels.length - 1 ? copy.finish : copy.next;
    if (event === 'step' && trigger.id === 'press') citation.focus();
    if (event === 'step' && trigger.id === 'check') feedback.focus();
    if (event === 'step' && trigger.id === 'retry') choices[0].focus();
    if (event === 'step' && trigger.id === 'advance') {
      if (state.step === 0) $('level-title').focus(); else choices[0].focus();
    }
    if (event === 'step' && trigger.id.startsWith('choose-')) choices.find(x => x.dataset.gaAction === trigger.id)?.focus();
    if (event === 'reset' && trigger === undefined) $('level-title').focus();
  }
  $('language').addEventListener('click', () => {
    locale = locale === 'en' ? 'zh-CN' : 'en';
    render();
  });
  $('replay').addEventListener('click', () => game.reset(game.state().seed));
  action.addEventListener('click', () => game.step(action.dataset.gaAction));
  const seed = Number(params.get("seed")) >>> 0 || 1;
  game.reset(seed);
  game.on(render);
  render();
})();
