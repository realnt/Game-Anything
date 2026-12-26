"""Case 03, stage two: real UI commits, never synthesize a saved attempt. Old build is a red control."""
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
   window.qaFault=false;window.qaWrites=[];
   Storage.prototype.setItem=function(k,v){if(this===localStorage){qaWrites.push(k);if(k===window.qaFault)throw Error('synthetic denial')}return set.call(this,k,v)}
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
  def filled(slots):assert css('[data-slot].filled').count()==sum(i is not None for i in slots) and snap()['slots']==slots
  def fresh(ids):
   clk('#btn-clear-forge')
   for k in ids:card(k)
  def send():clk('#btn-submit-forge')
  p.goto(url);enter()
  if not web:clk('#city91-new')
  shield(3);clk('[data-ally="chen"]');submit('ev_ban_notice');shield(2);submit('ev_sensors');clk('#btn-next-stage');clk('[data-sidx="2"]');clk('#btn-hold')
  expect(css('.feedback-panel.unlock')).to_be_visible()
  original=earned();submit('ev_subway');expect(css('[data-cid]').first).to_be_visible()
  deck=css('[data-cid]').evaluate_all('ns=>ns.map(n=>n.dataset.cid)')
  card(C);card(E)
  if case=='red':
   assert snap()['phase']=='boundary';p.reload();enter();expect(css('#city91-resume')).to_have_count(0);print('RED actual partial argument lost on preceding head',web,width,flush=True);return
  filled([C,E,None]);assert snap()['base']['ally']=='chen' and snap()['base']['audit']==1
  if case=='denial':
   p.evaluate("k=>{window.qaFault=k}",K);before=snap();card(R);expect(css('#city91-panel')).to_be_visible()
   assert snap()==before and earned()==original;print('PASS denied edit not applied',web,width,flush=True);return
  if case=='stale':
   p.evaluate("k=>{const x=JSON.parse(localStorage.getItem(k));x.rev+=1;localStorage.setItem(k,JSON.stringify(x))}",K);before=snap()
   card(R);expect(css('#city91-panel')).to_be_visible();assert before==snap() and earned()==original;print('PASS stale editor did not overwrite',web,width,flush=True);return
  before=snap();reload();filled([C,E,None]);shield(2)
  assert deck==css('[data-cid]').evaluate_all('ns=>ns.map(n=>n.dataset.cid)') and snap()==before and earned()==original
  if case=='ledger':
   card(R);p.evaluate('k=>qaFault=k',B);send();expect(css('#city91-panel')).to_be_visible()
   assert snap()['phase']=='afterForge' and earned()[1]==original[1] and json.loads(earned()[0])['cases']['case_phantom_surge/ps_s2']
   after=earned();p.reload();enter();expect(css('#city91-resume')).to_have_count(0);assert earned()==after
   print('PASS second ledger write denial fences, no replay',web,width,flush=True);return
  # In Mode A a correct but misordered reconstruction is not charged.
  fresh([E,C,R]);send();shield(2);assert snap()['notice']=='arrange'
  fresh([C,'ps2_e_irrel',R]);send();shield(1);assert snap()['notice']=='spent'
  clk('#btn-lang');reload();shield(1);filled([C,'ps2_e_irrel',R]);send();shield(1);assert snap()['notice']=='repeat'
  fresh(['ps2_c_over',E,R]);send();shield(0);before=snap();reload();shield(0);assert snap()==before
  clk('#resume-stage');shield(3);filled(['ps2_c_over',E,R]);assert snap()['spent']==3
  fresh([C,E,R]);before=snap();reload();shield(3);filled([C,E,R])
  assert before==snap() and earned()==original
  send();expect(css('#btn-next-stage')).to_be_visible();assert snap()['phase']=='afterForge'
  j,b=map(json.loads,earned());key='case_phantom_surge/ps_s2'
  assert all(k in j['cases'] for k in [key,'case_phantom_surge/ps_s1']) and b['wins'].count(key)==1 and j['first']['correlation_causation']
  final=earned();p.reload();enter();expect(css('#city91-resume')).to_have_count(0);assert earned()==final and not errors
  print('PASS editable/resumable CER, shields, repeat, recess, language, audit, help, prior ruling, one explicit win, honest later boundary',web,width,flush=True)
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('web',type=Path);a.add_argument('offline',type=Path);a.add_argument('--chrome',required=True);a.add_argument('--old',action='store_true');a.add_argument('--case',action='append');a.add_argument('--platform',choices=['web','file','all'],default='all');args=a.parse_args()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=args.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  for web in {'all':[True,False],'web':[True],'file':[False]}[args.platform]:
   for name in (['red'] if args.old else args.case or ['normal','denial','stale','ledger']):run(b,args.web if web else args.offline,web,name,1280 if web else 390)
  b.close()
