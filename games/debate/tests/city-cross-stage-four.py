"""Case 03, stage four: real UI commits, never synthesize a saved attempt. Old build is a red control."""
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
  submit('ev_subway');fresh([C,'ps2_e_irrel',R]);send();shield(2)
  fresh([C,E,R]);send();expect(css('#btn-next-stage')).to_be_visible()
  clk('#btn-next-stage');clk('[data-sidx="1"]');submit('ev_retail')
  original=earned();key='case_phantom_surge/ps_s4'
  if case=='deny-next':
   p.evaluate('k=>qaFault=k',K);clk('#btn-next-stage');expect(css('#city91-panel')).to_be_visible()
   assert snap()['stage']=='ps_s3' and earned()==original;return
  clk('#btn-next-stage');clk('[data-sidx="1"]');clk('#btn-hold')
  if case=='red':
   assert snap()['stage']=='ps_s3';p.reload();enter();expect(css('#city91-resume')).to_have_count(0);return
  assert snap()['stage']=='ps_s4' and snap()['charter']==1
  clk('[data-ally="lin"]');clk('#btn-lang');current=snap()
  if case in ['witness','witness-red']:
   # Matching a real file-reload observation: prior checkpoint, both ledgers
   # and key listing temporarily disappear, but this tab's real seen bit survives.
   assert p.evaluate("k=>sessionStorage.getItem(k+':seen')",K)=='1'
   before=[snap(),earned()]
   ctx.add_init_script('''(()=>{const get=Storage.prototype.getItem,own=Object.hasOwn,set=Storage.prototype.setItem;
    const ks=['debate91_city_cross_v1','debate293_journal','debate29_book'];
    window.fold=true;window.attempted=[];
    Storage.prototype.getItem=function(k){return this===localStorage&&fold&&ks.includes(k)?null:get.call(this,k)};
    Object.hasOwn=function(o,k){return o===localStorage&&fold&&ks.includes(k)?false:own(o,k)};
    Storage.prototype.setItem=function(k,v){if(this===localStorage&&ks.includes(k))attempted.push(k);return set.call(this,k,v)};
   })()''');p.reload()
   gate=css('#ledger-boot-panel')
   if case=='witness-red':
    expect(css('#open-hub-btn')).to_be_visible();expect(gate).to_have_count(0);return
   expect(gate).to_be_visible();clk('#ledger-boot-recheck');expect(gate).to_be_visible()
   assert p.evaluate('attempted')==[];p.evaluate('fold=false');clk('#ledger-boot-recheck')
   expect(css('#open-hub-btn')).to_be_visible();assert [snap(),earned()]==before and p.evaluate('attempted')==[];return
  if case=='stale':
   p.evaluate("k=>{const s=JSON.parse(localStorage.getItem(k));++s.rev;localStorage.setItem(k,JSON.stringify(s))}",K);changed=snap()
   clk('[data-sidx="0"]');expect(css('#city91-panel')).to_be_visible();assert snap()==changed and earned()==original;return
  if case=='normal':
   reload();shield(2);assert snap()==current and earned()==original
   expect(css('.feedback-panel.unlock')).to_be_visible()
   drawer();clk('#tab-records');assert css('#side-col .ev-item').count()==3
   clk('#tab-evidence');clk('[data-sel-ev="ev_emergency"]');close();assert snap()['charter']==2
  def pair(e,fields,commit=True):
   drawer();clk('[data-pres-ev="'+e+'"]')
   for k in fields:clk('[data-field="'+str(k)+'"]')
   clk('#quote-field' if commit else '#present-cancel')
  if case=='normal':
   pair('ev_sensors',[1,2]);shield(1);assert snap()['seen'][-1]=='ps4_1/ev_sensors'
   pair('ev_sensors',[0,1]);shield(1);assert snap()['notice']=='repeat'
   pair('ev_emergency',[0,2]);expect(css('#present-confirm')).to_be_visible();assert snap()['phase']=='cross'
   clk('#present-cancel');close();pair('ev_emergency',[0,1],False);close()
   reload();assert snap()['stage']=='ps_s4' and snap()['phase']=='cross';shield(1)
  pair('ev_emergency',[0,1]);snap4=snap();assert snap4['phase']=='forge'
  c4,e4,r4='ps4_c_ok','ps4_e_ok','ps4_r_ok'
  if case=='normal':
   card(c4);reload();assert snap()['slots']==[c4,None,None]
   fresh([c4,'ps4_e_wrong',r4]);send();shield(0);current=snap();reload();assert snap()==current;shield(0)
   clk('#resume-stage');shield(3)
  fresh([c4,e4,r4]);current=snap()
  if case in ['lost-ack-j','lost-ack-b','post-old-j','post-old-b']:
   # A real ledger write lands, then a stale checkpoint read makes its ACK
   # fail. Open a brand-new tab (not a reload with the previous sessionStorage).
   # Hide only the landed ledger behind its actual valid pre-W4 value.
   target=J if case.endswith('-j') else B
   after=case.startswith('post-old')
   p.evaluate("""([target,k,stale,old,after])=>{const set=Storage.prototype.setItem,get=Storage.prototype.getItem;
    Storage.prototype.setItem=function(key,v){const r=set.call(this,key,v);
     if(this===localStorage&&key===target){window.hide=true;if(after)throw Error('post-write')}return r};
    Storage.prototype.getItem=function(key){return this===localStorage&&window.hide&&key===(after?target:k)?(after?old:stale):get.call(this,key)}}""",[target,K,json.dumps(current,ensure_ascii=False,separators=(',',':')),original[0 if target==J else 1],after])
   send();expect(css('#city91-panel')).to_be_visible()
   if after:
    clk('#city91-back');expect(css('#city91-panel')).to_be_visible()
    p.keyboard.press('Escape');expect(css('#city91-panel')).to_be_visible()
   p.evaluate('hide=false')
   landed=earned();assert key in json.loads(landed[0])['cases']
   assert (key in json.loads(landed[1])['wins'])==(target==B)
   assert snap().get('receipt')==('pendingJ' if target==J else 'pendingB')
   ctx.add_init_script(("""(()=>{const get=Storage.prototype.getItem;window.hidden=true;
    Storage.prototype.getItem=function(k){return this===localStorage&&window.hidden&&k===LEDGER?OLD:get.call(this,k)}})()""").replace('LEDGER',json.dumps(target)).replace('OLD',json.dumps(original[0 if target==J else 1])))
   cold=ctx.new_page();cold.goto(url);expect(cold.locator('#ledger-boot-panel')).to_be_visible()
   cold.locator('#ledger-boot-recheck').click();expect(cold.locator('#ledger-boot-panel')).to_be_visible();assert earned()==landed
   cold.evaluate('hidden=false');cold.locator('#ledger-boot-recheck').click();expect(cold.locator('#open-hub-btn')).to_be_visible()
   assert earned()==landed;return
  if case in ['partial','after-write','partial-cold','partial-red','no-j']:
   p.evaluate('k=>qaAfter=k' if case=='after-write' else 'k=>qaFault=k',J if case=='no-j' else B);send();expect(css('#city91-panel')).to_be_visible()
   if case=='no-j':
    assert earned()==original and snap()['receipt']=='pendingJ'
    clk('#city91-back');expect(css('#city91-panel')).to_be_visible()
    p.reload();expect(css('#ledger-boot-panel')).to_be_visible();clk('#ledger-boot-recheck')
    assert earned()==original;return
   landed=earned()
   if case in ['partial-cold','partial-red']:
    # J was durably observed before B was refused. A returned pre-W4 J
    # must not be trusted after reload; the J-only receipt never implies a win.
    ctx.add_init_script("""(()=>{const get=Storage.prototype.getItem;window.staleJ=true;
     window.readRawJ=()=>get.call(localStorage,'debate293_journal');
     Storage.prototype.getItem=function(k){return window.staleJ&&k==='debate293_journal'?OLD:get.call(this,k)}})()""".replace('OLD',json.dumps(original[0])))
    p.reload()
    if case=='partial-red':
     expect(css('#open-hub-btn')).to_be_visible();return
    expect(css('#ledger-boot-panel')).to_be_visible();clk('#ledger-boot-recheck');assert p.evaluate('readRawJ()')==landed[0]
    p.evaluate('staleJ=false');clk('#ledger-boot-recheck');expect(css('#ledger-boot-panel')).to_be_visible()
    # B SET threw. Even once J is readable, the missing B is ambiguous; don't fabricate W4.
    assert earned()==landed and key not in json.loads(landed[1])['wins'];return
   assert key in json.loads(landed[0])['cases'] and (key in json.loads(landed[1])['wins'])==(case=='after-write')
   shadow(J if case=='partial' else B,original[0 if case=='partial' else 1])
   clk('#city91-back');expect(css('#city91-panel')).to_be_visible()
   p.evaluate('()=>{shadowKey=null;qaFault=null;qaAfter=null}');clk('#city91-back');assert earned()==landed
   expect(css('#city91-panel')).to_have_count(1 if case=='partial' else 0);return
  send();expect(css('#btn-next-stage')).to_be_visible()
  j,b=map(json.loads,earned());assert key in j['cases'] and b['wins'].count(key)==1 and snap()['phase']=='afterForge'
  if case=='cold':
   j['stats']['other_probe']={'right':7,'total':8}
   p.evaluate('([k,j])=>localStorage.setItem(k,JSON.stringify(j))',[J,j]);saved=earned()
   ctx.add_init_script(('''(()=>{const get=Storage.prototype.getItem;window.staleJ=true;
    window.readRawJ=()=>get.call(localStorage,'debate293_journal');
    Storage.prototype.getItem=function(k){return window.staleJ&&k==='debate293_journal'?OLD:get.call(this,k)}})()''').replace('OLD',json.dumps(original[0])))
   p.reload();expect(css('#ledger-boot-panel')).to_be_visible();clk('#ledger-boot-recheck')
   assert p.evaluate('readRawJ()')==saved[0]
   p.evaluate('staleJ=false');clk('#ledger-boot-recheck');expect(css('#open-hub-btn')).to_be_visible();assert earned()==saved;return
  final=earned();p.reload();enter();expect(css('#city91-resume')).to_have_count(0)
  assert earned()==final and not errors
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('web',type=Path);a.add_argument('offline',type=Path);a.add_argument('--chrome',required=True);a.add_argument('--old',action='store_true');a.add_argument('--case',action='append');a.add_argument('--platform',choices=['web','file','all'],default='all');args=a.parse_args()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=args.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  for web in {'all':[True,False],'web':[True],'file':[False]}[args.platform]:
   for name in (['red'] if args.old else args.case or ['normal','deny-next','stale','partial','after-write','cold','partial-cold','no-j','lost-ack-j','lost-ack-b','post-old-j','post-old-b','witness']):
    run(b,args.web if web else args.offline,web,name,1280 if web else 390);print('PASS', web,name,flush=True)
  b.close()
