"""Case 03 embedded council: all four live stages, durable choices, ambiguous writes and navigation. No learner data."""
import argparse, json, runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
host=runpy.run_path(str(Path(__file__).with_name('city-cross-checkpoint.py')))['host']
K,J,B='debate91_city_cross_v1','debate293_journal','debate29_book'
C,E,R='ps2_c_ok','ps2_e_ok','ps2_r_ok'
def run(browser,path,web,case,width):
 with host(path.resolve(),web) as url,browser.new_context(viewport={'width':width,'height':844},has_touch=width<768,reduced_motion='reduce') as ctx:
  if not web:ctx.set_offline(True)
  ctx.add_init_script("""(()=>{if(!localStorage.getItem('qa')){
   for(const [k,v] of Object.entries({qa:'1',debate28_path_1:'1',debate28_path_2:'1',debate28_speed:'instant',debate28_ab:'A',debate28_lang:LANG}))localStorage.setItem(k,v)}
   const set=Storage.prototype.setItem;
   window.qaFault=false;window.qaAfter=false;
   Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===window.qaFault)throw Error('synthetic denial');const r=set.call(this,k,v);if(this===localStorage&&k===window.qaAfter)throw Error('synthetic post-write');return r}
  })()""".replace('LANG',json.dumps('zh' if width<768 else 'en')))
  p=ctx.new_page();p.set_default_timeout(10000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  def css(s):return p.locator(s)
  def clk(s):css(s).click();p.evaluate("k=>navigator.locks.request(k,()=>true)",K)
  def enter():clk('#open-hub-btn');clk('[data-story="2"]')
  def snap():return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',K)
  def earned():return p.evaluate('ks=>ks.map(k=>localStorage.getItem(k))',[J,B])
  def reload():
   before=[snap(),[len(i or '') for i in earned()]];p.reload();enter()
   if not css('#city91-resume').count():
    raise AssertionError(('No Continue after reload',before,[snap(),[len(i or '') for i in earned()]],css('#city91-panel').inner_text() if css('#city91-panel').count() else 'no checkpoint dialog'))
   clk('#city91-resume')
  def shield(n):expect(css('#shield-count')).to_have_attribute('aria-label',f'{n}/3')
  def submit(e):
   if width<768 and not css('#side-col').evaluate("e=>e.classList.contains('open')"):clk('#btn-mob-ev')
   clk(f'[data-pres-ev="{e}"]');clk('#present-submit')
  def card(k):clk(f'[data-cid="{k}"]')
  def fresh(ids):
   clk('#btn-clear-forge')
   for k in ids:card(k)
  def send():clk('#btn-submit-forge')
  def shadow(key,value):
   p.evaluate("""([key,stale])=>{window.shadowKey=key;const get=Storage.prototype.getItem;
    Storage.prototype.getItem=function(k){return this===localStorage&&k===shadowKey?stale:get.call(this,k)}}""",[key,value])
  p.goto(url);enter()
  if not web:clk('#city91-new')
  def drawer():
   if width<768 and not css('#side-col').evaluate("e=>e.classList.contains('open')"):clk('#btn-mob-ev')
  def close():
   if width<768 and css('#side-col').evaluate("e=>e.classList.contains('open')"):clk('#btn-close-drawer')
  submit('ev_sensors');clk('#btn-next-stage');clk('[data-sidx="2"]');clk('#btn-hold')
  submit('ev_subway')
  if case=='spent':fresh([C,'ps2_e_irrel',R]);send();shield(2)
  fresh([C,E,R]);send();clk('#btn-next-stage');clk('[data-sidx="1"]');submit('ev_retail')
  clk('#btn-next-stage');clk('[data-sidx="1"]');clk('#btn-hold')
  drawer();clk('[data-pres-ev="ev_emergency"]')
  for i in [0,1]:clk('[data-field="'+str(i)+'"]')
  clk('#quote-field');fresh(['ps4_c_ok','ps4_e_ok','ps4_r_ok']);send()
  expect(css('#btn-next-stage')).to_be_visible()
  j,b=map(json.loads,earned());assert len(b['wins'])==4
  before=earned()
  def leave_while_locked(action,back):
   p.evaluate('''k=>{let entered;const locked=new Promise(r=>entered=r);navigator.locks.request(k,()=>new Promise(r=>{window.unlock=r;entered()}));return locked}''',K)
   css(action).click();css(back).click();p.evaluate('()=>unlock()');p.evaluate("k=>navigator.locks.request(k,()=>true)",K)
   expect(css('[data-story="2"]')).to_be_visible()
  if case=='hold-next':
   original=snap();leave_while_locked('#btn-next-stage','#btn-back-hub')
   assert snap()==original and earned()==before;assert p.evaluate("localStorage.getItem('debate28_path_3')") is None;return
  if case=='entry-flag-denied':
   p.evaluate('k=>qaFault=k',J);clk('#btn-next-stage');expect(css('#city91-panel')).to_be_visible()
   assert snap()['entry']=='flag' and earned()==before
   clk('#city91-back');expect(css('#city91-panel')).to_be_visible();p.reload();expect(css('#ledger-boot-panel')).to_be_visible()
   assert earned()==before;return
  if case=='entry-path-denied':p.evaluate("qaFault='debate28_path_3'")
  clk('#btn-next-stage')
  if case=='entry-path-denied':
   expect(css('#city91-panel')).to_be_visible();assert snap()['entry']=='path'
   assert p.evaluate("localStorage.getItem('debate28_path_3')") is None
   p.reload();enter();expect(css('#city91-resume')).to_have_count(0);return
  expect(css('[data-inquiry="0"]')).to_be_visible()
  if case=='red':
   clk('[data-inquiry="1"]');clk('[data-minute="1"]');p.reload();enter()
   expect(css('#city91-resume')).to_have_count(0);assert snap()['phase']=='afterForge';return
  assert snap()['phase']=='council' and snap()['entry']=='ready'
  after=earned();j2,b2=map(json.loads,after)
  assert j['cases']==j2['cases'] and j['first']==j2['first'] and b2['wins']==b['wins']
  assert j2['flags']['case_phantom_surge'] and ('case_phantom_surge/clean' in b2['stamps'])==(case!='spent')
  assert p.evaluate("localStorage.getItem('debate28_path_3')")=='1'
  if case=='older-unrelated':
   # Shadow reads with the *actual* pre-Locker bytes, not a malformed ledger.
   # Then use the real AI Homework award to detect a stale in-memory overwrite.
   clk('#btn-to-hub-end');clk('#more-cases > summary');clk('[data-play-case="case_silent_locker"]')
   submit('ev_sl_policy');expect(css('#btn-next-stage')).to_be_visible()
   latest=earned();row=json.loads(latest[0])['cases']['case_silent_locker/sl_s1']
   clk('#btn-back-hub');clk('[data-story="2"]');clk('#city91-resume');expect(css('[data-inquiry="0"]')).to_be_visible()
   p.evaluate('''([j,b])=>{let get=Storage.prototype.getItem;window.mask=true;
    Storage.prototype.getItem=function(k){if(this===localStorage&&mask&&k==='debate293_journal')return j;
     if(this===localStorage&&mask&&k==='debate29_book')return b;return get.call(this,k)}}''',after)
   prior=snap();clk('[data-inquiry="0"]');expect(css('#city91-panel')).to_be_visible()
   assert snap()==prior;clk('#city91-back');expect(css('#city91-panel')).to_be_visible()
   p.evaluate("mask=false");clk('#city91-back');assert earned()==latest
   if not css('#more-cases').evaluate('e=>e.open'):clk('#more-cases > summary')
   clk('[data-play-case="case_ai_homework_ban"]');clk('[data-sidx="1"]');submit('ev_ai_scope')
   expect(css('#btn-next-stage')).to_be_visible();j,b=map(json.loads,earned())
   assert j['cases']['case_silent_locker/sl_s1']==row and 'case_silent_locker/sl_s1' in b['wins']
   assert 'case_ai_homework_ban/ai_s1' in b['wins'];return
  # Reads and UI redraws must not rewrite ANY earned storage.
  ctx.add_init_script("""(()=>{const set=Storage.prototype.setItem;window.writes=[];
    Storage.prototype.setItem=function(k,v){if(this===localStorage)writes.push(k);return set.call(this,k,v)}})()""")
  if case=='stale-fourth':
   ctx.add_init_script("""(()=>{const get=Storage.prototype.getItem;Storage.prototype.getItem=function(k){
    const raw=get.call(this,k);if(k==='debate29_book'&&raw){const b=JSON.parse(raw);b.wins.pop();return JSON.stringify(b)}return raw}})()""")
   p.reload();expect(css('#ledger-boot-panel')).to_be_visible();assert p.evaluate("writes")==[];return
  reload();expect(css('[data-inquiry="0"]')).to_be_visible()
  assert not p.evaluate("writes.filter(k=>k!== 'debate28_lang')"),p.evaluate("writes")
  clk('[data-inquiry="0"]');order=snap()['order']
  clk('[data-minute="2"]');expect(css('[role=alert]')).to_be_visible()
  reload();assert order==snap()['order'] and snap()['answer']==2
  expect(css('[data-minute="2"]')).to_have_attribute('aria-pressed','true')
  clk('#btn-lang');expect(css('[role=alert]')).to_be_visible()
  if case in ['hold-vote','hold-vote-header']:
   prior=snap()
   leave_while_locked('[data-minute="3"]','#btn-to-hub-end' if case=='hold-vote' else '#btn-back-hub')
   assert snap()==prior and earned()==after and p.evaluate("localStorage.getItem('debate28_city_0')") is None;return
  if case=='deny-vote':
   p.evaluate("qaFault='debate28_city_0'");clk('[data-minute="3"]');expect(css('#city91-panel')).to_be_visible()
   assert snap()['vote']=='pending' and p.evaluate("localStorage.getItem('debate28_city_0')") is None
   assert earned()==after;p.reload();enter();expect(css('#city91-resume')).to_have_count(0);expect(css('#city91-panel')).to_be_visible()
   assert not p.evaluate("writes")
   original=snap();clk('#city91-restart');clk('#city91-cancel');assert snap()==original and earned()==after
   clk('#city91-restart');clk('#city91-confirm');expect(css('#btn-obj')).to_be_visible();assert snap()['phase']=='cross' and earned()==after;return
  if case=='stale-tab':
   q=ctx.new_page();q.goto(url)
   q.locator('#open-hub-btn').click();q.locator('[data-story="2"]').click();q.locator('#city91-resume').click()
   q.locator('[data-minute="3"]').click();expect(q.locator('#city-outcome')).to_be_visible()
   current=snap();clk('[data-minute="1"]');expect(css('#city91-panel')).to_be_visible();assert snap()==current and earned()==after;return
  clk('[data-minute="3"]');expect(css('#city-outcome')).to_be_visible();assert snap()['vote']=='saved'
  assert p.evaluate("localStorage.getItem('debate28_city_0')")=='1'
  reload();expect(css('#city-outcome')).to_be_visible();assert not p.evaluate("writes")
  clk('#city-again');assert snap()['route']==1 and snap()['answer'] is None
  clk('[data-minute="0"]');expect(css('#city-outcome')).to_be_visible()
  assert p.evaluate("localStorage.getItem('debate28_city_1')")=='1' and earned()==after
  before=snap();clk('#btn-to-hub-end');clk('#resume-vote');expect(css('[data-inquiry="0"]')).to_be_visible()
  clk('[data-inquiry="1"]');clk('[data-minute="2"]');assert snap()==before and not errors,errors
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('web',type=Path);a.add_argument('offline',type=Path);a.add_argument('--chrome',required=True);a.add_argument('--old',action='store_true');a.add_argument('--case',action='append');a.add_argument('--platform',choices=['web','file','all'],default='all');args=a.parse_args()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=args.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  for web in {'all':[True,False],'web':[True],'file':[False]}[args.platform]:
   for name in (['red'] if args.old else args.case or ['normal','spent','deny-vote','stale-fourth','stale-tab','entry-flag-denied','entry-path-denied','hold-vote','hold-vote-header','hold-next','older-unrelated']):
    run(b,args.web if web else args.offline,web,name,1280 if web else 390);print('PASS', web,name,flush=True)
  b.close()
