(() => {
  const data=window.DEBATE_FALLACIES;
  const model=window.FallacyModel;
  const $=id=>document.getElementById(id);
  const strings={
    en:{
      back:'Homework case', title:'Spot the flaw', intro:'Check where the argument breaks. Some arguments have no clear flaw.',
      guided:'Start guided practice', direct:'Try without hints', reviewMisses:'Review missed patterns',
      guide:'Reasoning guide', lesson:'Read the example first', family:'Where does this argument break?',
      type:'What exactly went wrong?', correct:'That’s right', incorrect:'Not quite', picked:'You chose',
      term:'This is called', reply:'Opponent’s reply', proposal:'Your proposal', record:'Progress',
      test:'Read the argument', next:'Next', finish:'See result', done:'Practice complete',
      summary:'First-choice answers correct', sound:'No clear flaw', locked:'Not introduced yet',
      example:'Example', repair:'How to respond', restart:'Show practice options', newPattern:'New pattern',
      readFirst:'Read a different example, then try the homework argument.',
      guidedNote:'First choose where the argument breaks, then identify the specific flaw.',
      directLock:'Finish guided practice to unlock the no-hint check.',
      noMisses:'No missed patterns to review yet.'
    },
    'zh-CN':{
      back:'返回作业案例',title:'找出论证漏洞',intro:'看看论证在哪一步出了问题。有些说法没有明显漏洞。',
      guided:'开始引导练习',direct:'不看提示来一轮',reviewMisses:'复习错过的类型',
      guide:'论证速查',lesson:'先读一个例子',family:'这句话在哪一步出了问题？',
      type:'具体错在哪里？',correct:'答对了',incorrect:'还差一点',picked:'你选的是',
      term:'这个问题叫',reply:'对方的回应',proposal:'你的提议',record:'练习进度',
      test:'读这段论证',next:'下一步',finish:'查看结果',done:'练习完成',
      summary:'首次判断答对',sound:'没有明显漏洞',locked:'还没学到',
      example:'例子',repair:'可以怎么回应',restart:'返回练习选项',newPattern:'新类型',
      readFirst:'先读一个不同场景的例子，再判断作业辩论里的说法。',
      guidedNote:'先找论证在哪一步出了问题，再辨认具体类型。',
      directLock:'完成引导练习后，就可以不看提示做题。',
      noMisses:'目前没有需要复习的错题类型。'
    }
  };
  const params=new URLSearchParams(location.search);
  let lang=params.get('lang') ?? (navigator.language.startsWith('zh')?'zh-CN':'en');
  if(!strings[lang]) lang='en';
  const t=key=>strings[lang][key];
  const local=pair=>pair[lang==='zh-CN'?1:0];
  const storageKey='debate-fallacies-v1';
  let saved={introduced:[], guided:false, stats:{}};
  try {
    const value=JSON.parse(localStorage.getItem(storageKey));
    if (value && Array.isArray(value.introduced) && value.stats) saved=value;
  } catch {}
  const save=()=>{try {localStorage.setItem(storageKey,JSON.stringify(saved));} catch {}};
  let queue=[], mode='', position=0, phase='home', grade=null, firstCorrect=0, familyRight=true;
  function node(tag,text,css) {
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    if(css)el.className=css;
    return el;
  }
  function button(label,handler,id) {
    const el=node('button',label,'choice');
    el.type='button';
    if(id)el.dataset.answer=id;
    el.addEventListener('click',handler);
    return el;
  }
  const label=(id,group)=>id==='sound'?t('sound'):local(group==='family'?data.families[id].name:model.byId[id].label);
  function loadStep() {
    familyRight=true;
    grade=null;
    const current=queue[position];
    if(!current){
      if(mode==='guided')saved.guided=true;
      save();
      phase='done';
    } else if(mode==='guided' && model.byId[current.id] && !saved.introduced.includes(current.id)){
      phase='lesson';
    } else phase=mode==='guided'?'family':'type';
    render(true);
  }
  function start(which) {
    queue=model.queue(which,saved.stats);
    mode=which;position=0;firstCorrect=0;
    loadStep();
  }
  function submit(id) {
    if(grade)return;
    const row=queue[position];
    const expected=phase==='family'?(model.byId[row.id]?.family??'sound'):row.id;
    grade={stage:phase,chosen:id,expected,right:id===expected};
    if(phase==='family') {
      familyRight=grade.right;
      if(row.id==='sound')firstCorrect+=Number(grade.right);
    } else {
      const clean=grade.right&&familyRight;
      firstCorrect+=Number(clean);
      if(mode!=='guided') { saved.stats=model.record(saved.stats,row.id,row.variant,clean);save(); }
    }
    render();
    $('review').focus();
  }
  function next() {
    if(phase==='lesson') {
      const id=queue[position].id;
      saved.introduced.push(id);save();
      phase='family';render(true);return;
    }
    if(phase==='done'){phase='home';mode='';grade=null;render(true);return;}
    if(phase==='family' && queue[position].id!=='sound') {
      grade=null;phase='type';render(true);return;
    }
    position++;
    loadStep();
  }
  function guide() {
    $('guide-title').textContent=t('guide');
    $('codex').replaceChildren(...Object.entries(data.families).map(([id,family])=>{
      const section=node('section');
      section.append(node('h3',local(family.name)),node('p',local(family.question)));
      for(const entry of data.entries.filter(x=>x.family===id)) {
        const row=node('div',null,'record');
        if(saved.introduced.includes(entry.id)) {
          row.append(node('strong',local(entry.term)),node('p',local(entry.rule)),
            node('p',t('example')+': '+local(entry.example)),node('p',t('repair')+': '+local(entry.repair)));
          const stat=saved.stats[entry.id];
          if(stat) row.append(node('p',t('record')+': '+stat.hits+' / '+stat.shown));
        } else row.append(node('p','? · '+t('locked')));
        section.append(row);
      }
      return section;
    }));
  }
  function render(focus=false) {
    document.title=t('title');
    document.documentElement.lang=lang;
    $('back').textContent=t('back');$('back').href='index.html?lang='+lang;
    $('lang').textContent=lang==='en'?'中文':'English';
    $('lang').lang=lang==='en'?'zh-CN':'en';
    $('title').textContent=t('title');$('intro').textContent=t('intro');
    $('toolbar').replaceChildren();$('scenario').replaceChildren();$('responses').replaceChildren();
    $('position').textContent='';$('review').hidden=true;
    $('next').hidden=true;
    const step=$('step-title');
    if(phase==='home') {
      step.textContent=t('guidedNote');
      const bar=$('toolbar');
      bar.append(button(t('guided'),()=>start('guided'),'guided'));
      if(saved.guided)bar.append(button(t('direct'),()=>start('direct'),'direct'));
      if(Object.values(saved.stats).some(v=>v.missed))bar.append(button(t('reviewMisses'),()=>start('review'),'review'));
      $('scenario').append(node('p',t(saved.guided?'noMisses':'directLock')));
      if(saved.guided&&Object.values(saved.stats).some(v=>v.missed))$('scenario').replaceChildren();
    } else if(phase==='done') {
      step.textContent=t('done');
      $('scenario').append(node('p',t('summary')+': '+firstCorrect+' / '+queue.length));
      $('next').textContent=t('restart');$('next').hidden=false;
    } else {
      const row=queue[position];
      const entry=model.byId[row.id]??data.sound;
      $('position').textContent=t('record')+' '+(position+1)+' / '+queue.length;
      if(phase==='lesson') {
        step.textContent=t('lesson');
        $('scenario').append(node('p',t('readFirst')),node('div',local(entry.label)+'：'+local(entry.rule),'record'),
          node('p',t('example')+': '+local(entry.example)));
        $('next').textContent=t('test');$('next').hidden=false;
      } else {
        step.textContent=t(phase);
        $('scenario').append(node('p',t('proposal')+': '+local(data.motion)),
          node('p',t('reply'),'eyebrow'),node('blockquote',local(entry.lines[row.variant]),'record'));
        for(const id of model.options(row.id,phase,position+row.variant)){
          const el=button(label(id,phase),()=>submit(id),id);
          el.disabled=!!grade;
          $('responses').append(el);
        }
        if(grade) {
          const {stage,chosen,expected,right}=grade;
          const notes=[];
          if(!right)notes.push(t('picked')+': '+label(chosen,stage)+'. '+(chosen==='sound'?'':stage==='family'?local(data.families[chosen].question):local(model.byId[chosen].rule)));
          const explanation=stage==='type'&&row.id!=='sound'?t('term')+': '+local(entry.term)+'. ':'';
          notes.push((stage==='family'?label(expected,stage)+'. ':'')+explanation+local(entry.why));
          if(stage==='type'&&row.id!=='sound')notes.push(t('repair')+': '+local(entry.repair));
          $('review').className='feedback '+(right?'right':'wrong');
          $('review').replaceChildren(node('strong',t(right?'correct':'incorrect')),...notes.map(x=>node('p',x)));
          $('review').hidden=false;
          $('next').textContent=position===queue.length-1&&(phase==='type'||row.id==='sound')?t('finish'):t('next');
          $('next').hidden=false;
        }
      }
    }
    guide();
    if(focus)step.focus();
  }
  $('next').addEventListener('click',next);
  $('lang').addEventListener('click',()=>{lang=lang==='en'?'zh-CN':'en';render();});
  render();
})();
