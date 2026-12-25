"""Case 03, stage three: real UI commits, never synthesize a saved attempt. Old build is a red control."""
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
  p=ctx.new_page();p.set_default_timeout(4000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  def css(s):return p.locator(s)
  def clk(s):css(s).click();p.evaluate("k=>navigator.locks.request(k,()=>true)",K)
  def enter():clk('#open-hub-btn');clk('[data-story="2"]')
  def snap():return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',K)
  def earned():return p.evaluate('ks=>ks.map(k=>localStorage.getItem(k))',[J,B])
  def reload():
   p.reload();enter();clk('#city91-resume')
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
  original=earned();prior=snap()
  assert prior['phase']=='afterForge'
  if case in ['stale-earlier','r1-red']:
   # We just saw a confirmed second win. Simulate a stale but valid earlier
   # journal (getItem override only, real earned data untouched).
   j=json.loads(original[0]);del j['cases']['case_phantom_surge/ps_s2']
   p.evaluate("""([key,past])=>{const get=Storage.prototype.getItem;window.staleEarlier=true;
    Storage.prototype.getItem=function(k){if(staleEarlier&&k===key)return past;return get.call(this,k)}}""",[J,json.dumps(j)])
   clk('#btn-next-stage');expect(css('#city91-panel')).to_be_visible();clk('#city91-back')
   if case=='r1-red':
    expect(css('#city91-panel')).to_have_count(0);expect(css('[data-story="2"]')).to_be_visible();return
   expect(css('#city91-panel')).to_be_visible();clk('#city91-recheck');expect(css('#city91-panel')).to_be_visible()
   p.evaluate('staleEarlier=false');clk('#city91-recheck');expect(css('#btn-next-stage')).to_be_visible();assert earned()==original and snap()==prior
   clk('#btn-next-stage');assert snap()['stage']=='ps_s3';return
  if case=='deny-stale-back':
   p.evaluate('k=>qaFault=k',K);clk('#btn-next-stage');expect(css('#city91-panel')).to_be_visible()
   j=json.loads(original[0]);del j['cases']['case_phantom_surge/ps_s2']
   shadow(J,json.dumps(j));p.keyboard.press('Escape');expect(css('#city91-panel')).to_be_visible()
   p.evaluate('window.shadowKey=null');clk('#city91-back');expect(css('[data-story="2"]')).to_be_visible();assert earned()==original
   return
  if case=='deny-next':
   p.evaluate('k=>qaFault=k',K);clk('#btn-next-stage');expect(css('#city91-panel')).to_be_visible()
   assert snap()==prior and earned()==original;return
  clk('#btn-next-stage');shield(2);expect(css('.feedback-panel.unlock')).to_be_visible()
  clk('[data-ally="lin"]');clk('[data-sidx="1"]');clk('#btn-hold');submit('ev_sensors');shield(1)
  if case=='red':
   assert snap()['phase']=='afterForge';p.reload();enter();expect(css('#city91-resume')).to_have_count(0);return
  found=snap()
  assert found['stage']=='ps_s3' and found['seen']==['argument/ps2_c_ok/ps2_e_irrel/ps2_r_ok','ps3_1/ev_sensors'] and found['ally']=='lin' and found['helpAt']==2
  if case in ['partial-third','postwrite-third']:
   affected=J if case=='partial-third' else B
   if case=='partial-third':p.evaluate('k=>qaFault=k',B)
   else:p.evaluate('k=>qaAfter=k',B)
   submit('ev_retail');expect(css('#city91-panel')).to_be_visible()
   landed=earned();key='case_phantom_surge/ps_s3'
   assert key in json.loads(landed[0])['cases'] and (key in json.loads(landed[1])['wins'])==(case=='postwrite-third')
   shadow(affected,original[0 if affected==J else 1]);clk('#city91-back');expect(css('#city91-panel')).to_be_visible()
   p.evaluate('()=>{shadowKey=null;qaFault=null;qaAfter=null}');clk('#city91-back');expect(css('[data-story="2"]')).to_be_visible()
   assert earned()==landed;return
  if case=='bad-ledger':
   # Genuine checkpoint proves the second ruling was saved. Neither boot nor
   # Check again may reconstruct it from a stale journal.
   j=json.loads(original[0]);del j['cases']['case_phantom_surge/ps_s2'];p.evaluate('([k,x])=>localStorage.setItem(k,JSON.stringify(x))',[J,j])
   bad=earned();p.reload();expect(css('#ledger-boot-panel')).to_be_visible();clk('#ledger-boot-recheck');assert earned()==bad and snap()==found;return
  if case=='stale':
   p.evaluate("k=>{const x=JSON.parse(localStorage.getItem(k));x.rev++;localStorage.setItem(k,JSON.stringify(x))}",K);current=snap()
   clk('[data-sidx="0"]');expect(css('#city91-panel')).to_be_visible();assert snap()==current and earned()==original;return
  if case in ['cold-third','cold-red']:
   submit('ev_retail');expect(css('#btn-next-stage')).to_be_visible()
   assert snap()['stage']=='ps_s3' and snap()['phase']=='boundary'
   j=json.loads(earned()[0]);j['stats']['unrelated_legacy']={'right':7,'total':8}
   p.evaluate('([k,j])=>localStorage.setItem(k,JSON.stringify(j))',[J,j])
   landed=earned()
   # Old but valid snapshot is returned for one reader; the raw newer store
   # still has W3 and a separate history value. A boot migration must not run.
   p.add_init_script("""(()=>{const get=Storage.prototype.getItem;
    window.staleThird=true;window.rawJ=()=>get.call(localStorage,'debate293_journal');
    Storage.prototype.getItem=function(k){return staleThird&&k==='debate293_journal'?OLDER:get.call(this,k)}})()""".replace('OLDER',json.dumps(original[0])))
   p.reload()
   if case=='cold-red':
    expect(css('#open-hub-btn')).to_be_visible();assert 'unrelated_legacy' not in json.loads(p.evaluate('rawJ()'))['stats'];return
   expect(css('#ledger-boot-panel')).to_be_visible();clk('#ledger-boot-recheck');assert p.evaluate('rawJ()')==landed[0]
   p.evaluate('staleThird=false');clk('#ledger-boot-recheck');expect(css('#open-hub-btn')).to_be_visible();assert earned()==landed
   enter();expect(css('#city91-resume')).to_have_count(0);return
  clk('#btn-lang');reload();assert snap()==found and earned()==original;shield(1)
  drawer();clk('#tab-records');assert css('#side-col .ev-item').count()==2;clk('#tab-evidence')
  clk('[data-sel-ev="ev_retail"]');close();assert not snap()['retailNew']
  submit('ev_sensors');shield(1);assert snap()['notice']=='repeat'
  submit('ev_ban_notice');shield(0);before=snap();reload();shield(0);assert snap()==before
  clk('#resume-stage');shield(3)
  # A cancelled confirmation, including on the last correct exhibit, is not a submission.
  drawer();clk('[data-pres-ev="ev_retail"]');clk('#present-cancel');close();reload();assert earned()==original
  submit('ev_retail');expect(css('#btn-next-stage')).to_be_visible()
  j,b=map(json.loads,earned());key='case_phantom_surge/ps_s3'
  assert key in j['cases'] and b['wins'].count(key)==1 and snap()['phase']=='boundary'
  final=earned();p.reload();enter();expect(css('#city91-resume')).to_have_count(0);assert earned()==final and not errors
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('web',type=Path);a.add_argument('offline',type=Path);a.add_argument('--chrome',required=True);a.add_argument('--old',action='store_true');a.add_argument('--case',action='append');a.add_argument('--platform',choices=['web','file','all'],default='all');args=a.parse_args()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=args.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  for web in {'all':[True,False],'web':[True],'file':[False]}[args.platform]:
   for name in (['red'] if args.old else args.case or ['normal','deny-next','stale','bad-ledger','stale-earlier','deny-stale-back','partial-third','postwrite-third','cold-third']):
    run(b,args.web if web else args.offline,web,name,1280 if web else 390);print('PASS', web,name,flush=True)
  b.close()
