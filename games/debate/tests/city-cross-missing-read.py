"""Case 03: a read of null must not silently replace a known or unverified offline attempt.
Use isolated synthetic storage, read through the native getter to compare opaque durable bytes.
Pass the exact built dist/index.html and dist-offline/OPEN_ME.html; --before may be source.
"""
import argparse
import json
import pathlib
import runpy
import os
import tempfile
from playwright.sync_api import expect, sync_playwright

host = runpy.run_path(str(pathlib.Path(__file__).with_name('city-cross-checkpoint.py')))['host']
K, M = 'debate91_city_cross_v1', 'qa-unrelated-marker'
J, B = 'debate293_journal', 'debate29_book'
HOOK = """(() => {
 const k='debate91_city_cross_v1',m='qa-unrelated-marker';
 const hint=k+':seen';
 const get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
 const l=localStorage,s=sessionStorage;
 window.qa={hint,mask:false,deny:false,unlisted:false,writes:[],direct:key=>get.call(l,key),
  seen:()=>get.call(s,hint),forget:()=>remove.call(s,hint),put:(key,value)=>set.call(l,key,value)};
 // Simulate both distinguishable failures: only the getter is wrong, or the key
 // is also absent from the application's native own-property view. Preserve qa.direct.
 const hasOwn=Object.hasOwn;
 Object.hasOwn=function(obj,key){return qa.mask&&qa.unlisted&&obj===l&&key===k ? false : hasOwn(obj,key)};
 Storage.prototype.getItem=function(key){
  if(this===l&&qa.mask&&(key===k||key===m))return null;
  if(this===s&&qa.deny&&key===hint)throw new DOMException('synthetic marker denial','SecurityError');
  return get.call(this,key);
 };
 Storage.prototype.setItem=function(key,value){
  if(this===s&&qa.deny&&key===hint)throw new DOMException('synthetic marker denial','SecurityError');
  if(this===l&&[k,'debate293_journal','debate29_book'].includes(key))qa.writes.push(key);
  return set.call(this,key,value);
 };
})()"""
def check(b,path,web,scenario,legacy=False):
 with host(path.resolve(),web) as url, b.new_context(
     has_touch=not web, viewport={'width':1280 if web else 390,'height':844}, reduced_motion='reduce') as ctx:
  if not web:ctx.set_offline(True)
  ctx.add_init_script(HOOK);p=ctx.new_page();p.set_default_timeout(5000);errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.goto(url)
  # Synthetic values are planted once by the test, never by a reload hook.
  p.evaluate("""(lang)=>{for(const [k,v] of Object.entries({debate28_path_1:'1',debate28_path_2:'1',
    debate28_speed:'instant',debate28_lang:lang,debate28_guide_seen:'1','qa-unrelated-marker':'opaque 🦉'}))qa.put(k,v)}""",
    'en' if web else 'zh')
  p.reload()
  def open_case():
   p.locator('#open-hub-btn').click();p.locator('[data-story="2"]').click()
  def raw():return p.evaluate('(k)=>qa.direct(k)',K)
  def writes():return p.evaluate('qa.writes.slice()')
  def exists(sel):return p.locator(sel).count()>0
  def panel_text(s):expect(p.locator('#city91-message')).to_contain_text(s)
  def focus_recheck():
   expect(p.locator('#city91-panel')).to_have_attribute('aria-describedby','city91-message')
   expect(p.locator('#city91-recheck')).to_be_focused()
  def masked():p.evaluate('qa.mask=true');assert p.evaluate('([k,m])=>[localStorage.getItem(k),localStorage.getItem(m)]',[K,M])==[None,None]
  if scenario=='marker-denied':p.evaluate('qa.deny=true')
  open_case()
  if not legacy and (not web or scenario=='marker-denied'):
   focus_recheck();assert raw() is None and writes()==[], writes()
   p.locator('#city91-new').click()
  expect(p.locator('#shield-count')).to_have_attribute('aria-label','3/3')
  before=raw();assert json.loads(before)['rev']==0 and writes()==[K]
  p.locator('#btn-hold').click();expect(p.locator('.feedback-panel.press')).to_be_visible()
  old=raw();assert json.loads(old)['rev']==1 and json.loads(old)['attempt']==json.loads(before)['attempt']
  award_bytes=p.evaluate('([j,b])=>[qa.direct(j),qa.direct(b)]',[J,B])
  if not legacy and scenario not in ('marker-denied',):assert p.evaluate('qa.seen()')=='1'
  p.reload()
  # Invoke only after reload; the real browser has already read its own underlying storage.
  if scenario=='marker-denied':p.evaluate('qa.deny=true')
  if scenario in ('unknown-file','listed-no-witness'):p.evaluate('qa.forget()')
  assert raw()==old
  p.evaluate('(hide)=>qa.unlisted=hide',scenario!='listed-no-witness');masked();open_case()
  if legacy:
   expect(p.locator('#city91-panel')).to_be_visible() # candidate writes rev0, then fails its readback
   assert json.loads(raw())['attempt']!=json.loads(old)['attempt'] and json.loads(raw())['rev']==0
   assert writes()==[K]
   print('RED old entered and replaced hidden rev1 before post-write failure', 'web' if web else 'file',flush=True);return
  focus_recheck();assert raw()==old and writes()==[] and not exists('#city91-resume')
  if scenario in ('known','stale','listed-no-witness'):
   panel_text('evidence of an earlier' if web else '有过存档')
   assert not exists('#city91-new') and not exists('#city91-restart')
   p.locator('#city91-recheck').click();focus_recheck()
   assert raw()==old and writes()==[]
   # Escape must return focus to the selected chapter, without modifying either save.
   p.keyboard.press('Escape');expect(p.locator('[data-story="2"]')).to_be_focused()
   p.locator('[data-story="2"]').press('Enter');focus_recheck()
  else:
   panel_text('could replace' if web else '可能会替换')
   assert exists('#city91-new') and not exists('#city91-restart')
  p.evaluate('qa.mask=false')
  if scenario in ('known','stale','listed-no-witness'):p.locator('#city91-recheck').press('Enter')
  else:p.locator('#city91-new').press('Enter') # incumbent must win even for explicit Start
  expect(p.locator('#city91-resume')).to_be_visible()
  assert raw()==old and writes()==[]
  if scenario=='stale':
   p.locator('#city91-restart').click()
   newer=json.loads(old);newer['rev']+=1;newer['guide']=True
   new=json.dumps(newer,separators=(',',':'),ensure_ascii=False)
   p.evaluate('([k,v])=>qa.put(k,v)',[K,new]);p.locator('#city91-confirm').click()
   expect(p.locator('#city91-panel')).to_contain_text('could not be confirmed' if web else '无法确认当前记录')
   assert raw()==new and writes()==[]
  else:
   p.locator('#city91-resume').click();expect(p.locator('.feedback-panel.press')).to_be_visible()
   assert raw()==old and writes()==[]
  assert p.evaluate('([j,b])=>[qa.direct(j),qa.direct(b)]',[J,B])==award_bytes and not errors,errors
  print('PASS',scenario,'Web-EN1280' if web else 'file-ZH390',flush=True)

def control(b,tmp):
 # No game, no reload retry and no assumptions about how physical devices persist file:// storage.
 q=pathlib.Path(tmp)/'empty.html';q.write_text('<!doctype html><title>Storage observation control</title>')
 with b.new_context() as c:
  c.set_offline(True);c.add_init_script(HOOK);p=c.new_page();p.goto(q.as_uri())
  p.evaluate("([k,m])=>{qa.put(k,'opaque');qa.put(m,'other');sessionStorage.setItem(qa.hint,'1')}",[K,M])
  p.reload();p.evaluate('qa.mask=true')
  result=p.evaluate('([k,m])=>[localStorage.getItem(k),localStorage.getItem(m),qa.direct(k),qa.direct(m),qa.seen()]',[K,M])
  assert result==[None,None,'opaque','other','1'],result
  assert p.evaluate("Object.keys(sessionStorage)")==[K+':seen']
  other=pathlib.Path(tmp)/'another-local-copy.html';other.write_text('<!doctype html><title>Other storage control</title>')
  p.goto(other.as_uri())
  print('OBS other offline file in same tab (local marker, session marker):',p.evaluate('(k)=>[qa.direct(k),qa.seen()]',K),flush=True)
  print('PASS minimal same-file control: two injected nulls, two opaque bytes + tab marker retained',flush=True)

if __name__=='__main__':
 ap=argparse.ArgumentParser();ap.add_argument('--web',type=pathlib.Path,required=True)
 ap.add_argument('--offline',type=pathlib.Path,required=True);ap.add_argument('--before',type=pathlib.Path)
 ap.add_argument('--chrome',default=os.environ.get('CHROME_BIN'));a=ap.parse_args()
 with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
  browser=pw.chromium.launch(executable_path=a.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  try:
   control(browser,tmp)
   for web,path in [(True,a.web),(False,a.offline)]:
    if a.before:check(browser,a.before,web,'known',True)
    for mode in ['known','stale','marker-denied','listed-no-witness']+([] if web else ['unknown-file']):check(browser,path,web,mode)
  finally:browser.close()

