"""Case 03: original Next advances once; resume the subway cross-examination without repeating a ruling."""
from pathlib import Path
import argparse, json, re, runpy
from playwright.sync_api import sync_playwright, expect
host = runpy.run_path(str(Path(__file__).with_name('city-cross-checkpoint.py')))['host']
K,J,B='debate91_city_cross_v1','debate293_journal','debate29_book'
def run(browser,path,web,mode):
 with host(path.resolve(),web) as url,browser.new_context(viewport={'width':1280 if web else 390,'height':844},has_touch=not web,reduced_motion='reduce') as ctx:
  if not web:ctx.set_offline(True)
  lang='en' if web else 'zh'
  ctx.add_init_script("""(()=>{if(!localStorage.getItem('qa')){for(const [k,v] of Object.entries({qa:'1',debate28_path_1:'1',debate28_path_2:'1',debate28_speed:'instant',debate28_lang:LANG}))localStorage.setItem(k,v)}
   const set=Storage.prototype.setItem,get=Storage.prototype.getItem,own=Object.hasOwn;
   window.qaMasked=null;window.qaUnlisted=false;window.qaRaw=k=>get.call(localStorage,k);
   Storage.prototype.getItem=function(k){return this===localStorage&&k===qaMasked?null:get.call(this,k)};
   Object.hasOwn=function(o,k){return o===localStorage&&k===qaMasked&&qaUnlisted?false:own(o,k)};
   window.qaWrites=[];window.qaFault=false;
   Storage.prototype.setItem=function(k,v){if(this===localStorage){qaWrites.push(k);if(qaFault&&k===KEY)throw Error('test write denied')}return set.call(this,k,v)}
  })()""".replace("LANG",json.dumps(lang)).replace("KEY",json.dumps(K)))
  p=ctx.new_page();p.set_default_timeout(5000);errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  def raw():return p.evaluate("keys=>keys.map(k=>qaRaw(k))",[K,J,B])
  def snap():return json.loads(raw()[0])
  def enter():p.locator('#open-hub-btn').click();p.locator('[data-story="2"]').click()
  def reload():p.reload();enter();p.locator('#city91-resume').click()
  def shield(n):expect(p.locator('#shield-count')).to_have_attribute('aria-label',f'{n}/3')
  def topic(i):
   b=p.locator(f'[data-sidx="{i}"]');b.click();expect(b).to_have_class(re.compile('active'))
  def evidence(e,kind='pres'):
   if not web and not p.locator('#side-col').evaluate("e=>e.classList.contains('open')"):
    p.locator('#btn-mob-ev').click()
   p.locator(f'[data-{kind}-ev="{e}"]').click()
  def close_drawer():
   p.locator('#btn-close-drawer').click()
   expect(p.locator('#side-col')).not_to_have_class(re.compile(r'\bopen\b'))
   assert snap()['drawer'] is False
  def submit(e):evidence(e);p.locator('#present-submit').click();expect(p.locator('#present-confirm')).to_have_count(0)
  p.goto(url);enter()
  if not web:p.locator('#city91-new').click()
  shield(3);p.locator('[data-ally="chen"]').click();expect(p.locator('.team-check [role=status]')).to_be_visible()
  submit('ev_ban_notice');shield(2);submit('ev_sensors');expect(p.locator('#btn-next-stage')).to_be_visible()
  before=raw();gate=snap();assert gate['phase']=='boundary'
  if mode=='abandon':
   p.evaluate('''(k)=>{window.locked=false;navigator.locks.request(k,()=>{locked=true;return new Promise(done=>window.release=done)})}''',K)
   p.wait_for_function('locked===true');p.locator('#btn-next-stage').click()
   p.locator('#btn-back-hub').click();expect(p.locator('[data-story="2"]')).to_be_visible()
   p.evaluate('(k)=>{release();return navigator.locks.request(k,()=>true)}',K)
   assert raw()==before,(before,raw())
   print('PASS abandoned Next does not advance in the hub',web,flush=True);return
  if mode=='denied':p.evaluate("qaFault=true")
  elif mode=='stale':p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));s.rev++;localStorage.setItem(k,JSON.stringify(s))}",K);before=raw()
  p.locator('#btn-next-stage').click()
  if mode in ['denied','stale']:
   expect(p.locator('#city91-panel')).to_be_visible();expect(p.locator('#stage-pill')).to_have_text('1 / 4')
   assert before==raw() and not errors;print('PASS',mode,web,flush=True);return
  expect(p.locator('#stage-pill')).to_have_text('2 / 4')
  if mode=='old':
   assert raw()==before;p.reload();enter();expect(p.locator('#city91-panel')).to_be_visible();expect(p.locator('#city91-resume')).to_have_count(0)
   print('RED: stage two not resumable',web,flush=True);return
  saved=snap();assert saved['stage']=='ps_s2' and saved['attempt']==gate['attempt'] and saved['rev']==gate['rev']+1 and saved['audit']==0
  if mode in ['listed-ledger','hidden-ledger']:
   # Enter from the hub without reload, isolating the Back path from boot behavior.
   # Use an opaque unrelated flag: keeping just this case's award would not suffice.
   p.evaluate('(k)=>{const j=JSON.parse(qaRaw(k));j.flags.syntheticUnrelated=true;localStorage.setItem(k,JSON.stringify(j))}',J)
   p.locator('#btn-back-hub').click()
   p.evaluate('([k,hide])=>{qaMasked=k;qaUnlisted=hide;qaWrites=[]}',[J,mode=='hidden-ledger'])
   p.locator('[data-story="2"]').click();expect(p.locator('#city91-recheck')).to_be_visible();base=raw()
   p.locator('#city91-back').click();expect(p.locator('#city91-panel')).to_be_visible()
   assert raw()==base and not any(k in [K,J,B] for k in p.evaluate('qaWrites'))
   p.evaluate('qaMasked=null');p.locator('#city91-recheck').click();p.locator('#city91-back').click()
   p.locator('#more-cases > summary').click();p.locator('[data-play-case="case_silent_locker"]').click()
   if not web:p.locator('#btn-mob-ev').click()
   p.locator('[data-pres-ev="ev_sl_policy"]').click();p.locator('#present-submit').click();expect(p.locator('#btn-next-stage')).to_be_visible()
   j=json.loads(raw()[1]);assert j['flags']['syntheticUnrelated'] and all(k in j['cases'] for k in ['case_silent_locker/sl_s1','case_phantom_surge/ps_s1']) and raw()[0]==base[0] and not errors
   print('PASS no empty-ledger Back or clobber after unrelated ruling',mode,web,flush=True);return
  if mode in ['ledger','late-ledger']:
   if mode=='late-ledger':
    p.reload();enter();expect(p.locator('#city91-resume')).to_be_visible()
   p.evaluate("k=>{const b=JSON.parse(localStorage.getItem(k));b.wins=[];localStorage.setItem(k,JSON.stringify(b))}",B);stored=raw()
   if mode=='ledger':
    p.reload();recheck=p.locator('#ledger-boot-recheck')  # The same missing award is protected before any case is opened.
   else:
    p.locator('#city91-resume').click();recheck=p.locator('#city91-recheck')
   expect(recheck).to_be_visible();expect(p.locator('#city91-resume')).to_have_count(0)
   observed=raw();assert observed==stored and not errors, (mode,web,stored,observed,errors,p.evaluate('qaWrites'))
   # An external repair makes the saved panel resumable again; checking never resubmits the award.
   p.evaluate('([k,v])=>localStorage.setItem(k,v)',[B,before[2]]);recheck.click()
   if mode=='ledger':enter()
   p.locator('#city91-resume').click()
   expect(p.locator('#stage-pill')).to_have_text('2 / 4');assert raw()[1:]==before[1:]
   print('PASS no false Continue or fabricated award',mode,web,flush=True);return
  reload();shield(2);expect(p.locator('#stage-pill')).to_have_text('2 / 4');assert snap()['helpAt']==0;expect(p.locator('[data-pres-ev="ev_subway"]')).to_have_count(0)
  topic(2);p.locator('#btn-hold').click();expect(p.locator('.feedback-panel.unlock')).to_be_visible();assert snap()['audit']==1
  p.locator('#btn-lang').click();reload();expect(p.locator('.feedback-panel.unlock')).to_be_visible()
  evidence('ev_subway','sel');expect(p.locator('[data-sel-ev="ev_subway"]')).to_have_attribute('aria-pressed','true');assert snap()['audit']==2
  if not web:close_drawer()
  submit('ev_ban_notice');shield(1);reload();shield(1);submit('ev_ban_notice');shield(1);assert snap()['notice']=='repeat'
  submit('ev_sensors');shield(0);reload();shield(0);p.locator('#resume-stage').click();shield(3);assert snap()['spent']==3 and snap()['audit']==2
  evidence('ev_subway');p.keyboard.press('Escape');expect(p.locator('#present-confirm')).to_have_count(0);assert snap()['phase']=='cross'
  if not web and p.locator('#side-col').evaluate("e=>e.classList.contains('open')"):close_drawer()
  submit('ev_subway');expect(p.locator('[data-cid]').first).to_be_visible();assert snap()['phase']=='boundary' and snap()['stage']=='ps_s2'
  after=raw();assert after[1:]==before[1:]
  p.reload();enter();expect(p.locator('#city91-panel')).to_be_visible();expect(p.locator('#city91-resume')).to_have_count(0)
  assert raw()==after and not errors;print('PASS stage2 help, prior award, shields, cross, audit, bilingual reload, repeat, recess, forge fence',web,flush=True)
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('web',type=Path);a.add_argument('offline',type=Path);a.add_argument('--chrome',required=True);a.add_argument('--before',type=Path);args=a.parse_args()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=args.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  for web in [True,False]:
   if args.before:run(b,args.before,web,'old')
   for mode in ['normal','denied','stale','ledger','late-ledger','listed-ledger','hidden-ledger','abandon']:run(b,args.web if web else args.offline,web,mode)
  b.close()
