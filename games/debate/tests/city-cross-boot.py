"""Isolated synthetic cold-start ledgers, true fresh/legacy migration, and recovery.
Use exact generated Web index and offline HTML. --before is optional R4 for the red control.
"""
import argparse,json,runpy
from pathlib import Path
from playwright.sync_api import expect,sync_playwright

host=runpy.run_path(str(Path(__file__).with_name('city-cross-checkpoint.py')))['host']
J,B,K='debate293_journal','debate29_book','debate91_city_cross_v1'
FIRST,OLD,OTHER='case_phantom_surge/ps_s1','case_four_day/fd_s2','case_silent_locker/sl_s1'
HOOK="""(() => {
 const [mode,lang,j,b,k,old,win]=PARAM;
 const g=Storage.prototype.getItem,s=Storage.prototype.setItem,own=Object.hasOwn;
 const jj={v:1,stats:{synthetic:{total:7}},history:{synthetic:{old:true}},first:{},flags:{old:true},cases:{},extra:'preserve'};
 const bb={v:1,wins:[old],stamps:['synthetic'],built:['opaque'],ext:'keep'};
 const row=Array.from({length:5},(_,i)=>({zh:'旧'+i,en:'old'+i}));
 const value=(key,v)=>s.call(localStorage,key,JSON.stringify(v));
 s.call(localStorage,'debate28_lang',lang);s.call(localStorage,'debate28_speed','instant');s.call(localStorage,'debate28_guide_seen','1');
 if(!['fresh','book-only'].includes(mode)){
  if(!['partial','deny','post-write','race'].includes(mode)){jj.cases[old]=row;jj.first.correlation_causation={title:row[0]}}
  value(j,jj);
 }
 if(mode!=='fresh')value(b,bb);
 if(mode==='bad')s.call(localStorage,j,'{bad');
 if(mode==='future')value(b,{v:9,untouched:true});
 if(mode==='stage2-stale'){
  value(k,{v:1,caseId:'case_phantom_surge',phase:'boundary',stage:'ps_s2',rev:5,attempt:'00000000-0000-4000-8000-000000000001'});
  bb.wins.push(win);jj.cases[win]=row;value(j,jj);value(b,bb);
 }
 window.qa={on:true,writes:[],see:key=>g.call(localStorage,key),fix:()=>{qa.on=false;if(mode==='bad')value(j,jj);if(mode==='future')value(b,bb)}};
 const rival=()=>{jj.flags.sibling=true;value(j,jj)};
 let n=0;
 Storage.prototype.getItem=function(key){
  if(this===localStorage&&qa.on){
   if((mode==='null'&&key===j)||(mode==='book-null'&&key===b))return null;
   if(mode==='throw'&&key===j)throw new DOMException('synthetic','SecurityError');
   if(mode==='race'&&key===j&&++n===2)rival();
   if(mode==='stage2-stale'&&key===b){const copy={...bb,wins:[old]};return JSON.stringify(copy)}
  }
  return g.call(this,key);
 };
 Storage.prototype.setItem=function(key,v){
  if(this===localStorage&&[j,b,k].includes(key)){
   qa.writes.push(key);
   if(qa.on&&mode==='deny')throw Error('synthetic before write');
   if(qa.on&&mode==='post-write'){s.call(this,key,v);throw Error('synthetic after write')}
  }
  return s.call(this,key,v)
 };
})()"""
def check(browser,url,web,mode,old=False):
 with browser.new_context(viewport={'width':1280 if web else 390,'height':844},has_touch=not web,reduced_motion='reduce') as ctx:
  if not web:ctx.set_offline(True)
  ctx.add_init_script(HOOK.replace('PARAM',json.dumps([mode,'en' if web else 'zh',J,B,K,OLD,FIRST])))
  p=ctx.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.set_default_timeout(4000);p.goto(url)
  snap=lambda:p.evaluate('([j,b,k])=>[qa.see(j),qa.see(b),qa.see(k)]',[J,B,K])
  writes=lambda:p.evaluate('qa.writes.slice()')
  if old:
   j,b,k=snap()
   assert p.locator('#ledger-boot-panel').count()==0 and J in writes() and 'old' not in json.loads(j)['flags']
   print('RED older journal overwritten on boot',mode,'web' if web else 'offline',flush=True);return
  panel=p.locator('#ledger-boot-panel');retry=p.locator('#ledger-boot-recheck');hub=p.locator('#open-hub-btn')
  if mode in ['fresh','book-only','partial','existing']:
   expect(panel).to_have_count(0);expect(hub).to_be_visible()
   assert writes()==([J] if mode in ['book-only','partial'] else [])
  else:
   expect(panel).to_be_visible();expect(retry).to_be_focused();p.keyboard.press('Escape');expect(panel).to_be_visible()
   before=snap();first_writes=writes()
   assert first_writes==([J] if mode in ['deny','post-write'] else []),(mode,first_writes)
   if mode not in ['race','deny','post-write']:
    retry.click();expect(panel).to_be_visible();assert snap()==before and writes()==[],(mode,writes())
   p.evaluate('qa.fix()');retry.click();expect(panel).to_have_count(0);expect(hub).to_be_focused()
   if mode in ['race','deny','post-write']:
    assert writes()==([J,J] if mode=='deny' else [J]),(mode,writes())
   else:assert writes()==[]
  rawj,rawb,rawk=snap()
  if mode!='fresh':
   j,b=json.loads(rawj),json.loads(rawb)
   assert OLD in j['cases'] and 'correlation_causation' in j['first'] and b['stamps']==['synthetic'] and b['ext']=='keep'
   if mode!='book-only':
    assert j['flags'].get('old') is True and j['extra']=='preserve' and j['stats']['synthetic']['total']==7
   if mode=='race':assert j['flags']['sibling']
   if mode=='stage2-stale':assert FIRST in b['wins'] and FIRST in j['cases']
   if mode in ['null','throw','existing','book-null']:
    assert j['cases'][OLD][4]['en']=='old4'
  if mode in ['null','book-null','throw','stage2-stale']:
   # A healthy unrelated game must use recovered data, never an empty-in-memory approximation.
   hub.click();p.locator('#more-cases > summary').click();p.locator('[data-play-case="case_silent_locker"]').click()
   if not web:p.locator('#btn-mob-ev').click()
   p.locator('[data-pres-ev="ev_sl_policy"]').click();p.locator('#present-submit').click()
   expect(p.locator('#btn-next-stage')).to_be_visible();a,c,k=snap()
   aj,cb=json.loads(a),json.loads(c);assert aj['cases'].pop(OTHER) and cb['wins'].count(OTHER)==1;cb['wins'].remove(OTHER)
   assert aj==j and cb==b and k==rawk
  assert not errs,errs
  print('PASS',mode,'web' if web else 'offline',flush=True)
if __name__=='__main__':
 q=argparse.ArgumentParser();q.add_argument('web',type=Path);q.add_argument('offline',type=Path);q.add_argument('--before',type=Path);q.add_argument('--chrome',required=True);args=q.parse_args()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=args.chrome,args=['--no-sandbox','--disable-dev-shm-usage'])
  for web in [True,False]:
   if args.before:
    with host(args.before.resolve(),web) as url:check(b,url,web,'null',True)
   with host((args.web if web else args.offline).resolve(),web) as url:
    for mode in ['fresh','book-only','partial','existing','null','book-null','throw','bad','future','race','deny','post-write','stage2-stale']:
     check(b,url,web,mode)
  b.close()
