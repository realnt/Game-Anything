"""#91: real, isolated first-round Case 03 actions. No production/learner data."""
import argparse, contextlib, functools, json, os, pathlib, re, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

KEY = "debate91_city_cross_v1"

@contextlib.contextmanager
def host(path, web):
    if not web:
        yield path.as_uri()
        return
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *_): pass
    srv = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(path.parent)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try: yield f"http://127.0.0.1:{srv.server_port}/{path.name}"
    finally: srv.shutdown(); srv.server_close()

def run(browser, path, web, is_old):
    with host(path, web) as url:
        ctx = browser.new_context(viewport={"width": 1280 if web else 390, "height": 844},
                                  reduced_motion="reduce", has_touch=not web)
        try:
            if not web:ctx.set_offline(True)
            lang = "en" if web else "zh"
            js = """(() => {if(!['file:','http:'].includes(location.protocol))return;
             if(!localStorage.getItem('qa-seeded')){
              for(const [k,v] of Object.entries({debate28_path_1:'1',debate28_path_2:'1',
                debate28_speed:'instant',debate28_lang:LANG,'qa-seeded':'1'})) localStorage.setItem(k,v);
             }
             window.denied=false;const set=Storage.prototype.setItem;
             Storage.prototype.setItem=function(k,v){
              if(window.denied && k===KEY)throw new DOMException('test','QuotaExceededError');
              return set.call(this,k,v)
             }
            })()""".replace("LANG",json.dumps(lang)).replace("KEY",json.dumps(KEY))
            ctx.add_init_script(js)
            errors=[]; external=[]
            ctx.on("page",lambda p:p.on("pageerror",lambda e:errors.append(str(e))))
            ctx.on("request",lambda r:external.append(r.url) if r.url.startswith(("http://","https://")) and not r.url.startswith("http://127.0.0.1:") else None)
            p=ctx.new_page()
            p.set_default_timeout(5000)
            def enter(p):
                p.locator("#open-hub-btn").click()
                p.locator('[data-story="2"]').click()
            def opt(p, i):
                p.locator(f'[data-sidx="{i}"]').click()
                expect(p.locator(f'[data-sidx="{i}"]')).to_have_class(re.compile(r'active'))
            def evidence(p, evid, field="pres"):
                if not web and not p.locator("#side-col").evaluate("e=>e.classList.contains('open')"):
                    p.locator("#btn-mob-ev").click()
                p.locator(f'[data-{field}-ev="{evid}"]').click()
            def close_drawer(p):
                p.locator("#btn-close-drawer").click()
                expect(p.locator("#side-col")).not_to_have_class(re.compile(r"\bopen\b"))
            def submit(p,e):
                evidence(p,e);p.locator("#present-submit").click()
            def shield(p,n):
                expect(p.locator("#shield-count")).to_have_attribute("aria-label",f"{n}/3")
            def raw(p):return p.evaluate("(k)=>localStorage.getItem(k)",KEY)
            def snap(p):return json.loads(raw(p))
            def equal_wait(p,key,value):
                p.wait_for_function("([s,k,v])=>JSON.parse(localStorage.getItem(s)||'null')?.[k]===v",arg=[KEY,key,value])
            def resume(p):
                p.reload();enter(p);p.locator("#city91-resume").click()
            p.goto(url);enter(p)
            if not web and not is_old: p.locator('#city91-new').click()
            shield(p,3)
            p.locator('[data-ally="lin"]').click()
            expect(p.locator('.team-check [role=status]')).to_be_visible()
            opt(p,1);p.locator('#btn-hold').click()
            expect(p.locator('.feedback-panel.press')).to_be_visible()
            submit(p,"ev_ban_notice");shield(p,2)
            if is_old:
                p.reload();enter(p);shield(p,3);assert not raw(p)
                assert not errors and not external,(errors,external)
                return "red control: wrong charge, shared check and statement lost on reload"
            equal_wait(p,"spent",1)
            p.locator('#btn-lang').click()
            resume(p);shield(p,2)
            expect(p.locator('[data-sidx="1"]')).to_have_class(re.compile('active'))
            expect(p.locator('.team-check [role=status]')).to_be_visible();assert snap(p)['ally']=='lin'
            expect(p.locator('.decision-feedback')).to_contain_text("我们双方" if web else "We both agree")
            submit(p,"ev_ban_notice");shield(p,2);equal_wait(p,"notice","repeat")
            expect(p.locator("#btn-dismiss-clerk")).to_have_count(0);assert snap(p)["guide"] is True
            evidence(p,"ev_sensors");p.locator("#present-cancel").click()
            # On phone, opening the separate drawer saves its state; Cancel never spends a shield.
            assert snap(p)["spent"]==1
            if not web and p.locator('#side-col').evaluate("e=>e.classList.contains('open')"):
                close_drawer(p)
            submit(p,"ev_sensors");shield(p,1);opt(p,0);submit(p,"ev_ban_notice");shield(p,0)
            resume(p);shield(p,0);expect(p.locator('#resume-stage')).to_be_visible()
            assert snap(p)['spent']==3 and len(snap(p)['seen'])==3
            p.locator('#resume-stage').click();shield(p,3);equal_wait(p,'notice',None)
            assert snap(p)['spent']==3 and snap(p)['seen']==[]
            evidence(p,"ev_sensors","sel")
            if not web:close_drawer(p)
            p.locator("#btn-obj").click();p.keyboard.press("Escape")
            assert snap(p)['phase']=='cross';expect(p.locator('#present-confirm')).to_have_count(0)
            p.locator("#btn-obj").click();p.locator("#present-submit").click()
            expect(p.locator('#btn-next-stage')).to_be_visible()
            gate=raw(p);assert json.loads(gate)['phase']=='boundary'
            wins=p.evaluate("JSON.parse(localStorage.getItem('debate29_book')).wins")
            assert wins.count('case_phantom_surge/ps_s1')==1,wins
            p.locator('#btn-next-stage').click();expect(p.locator('#stage-pill')).to_have_text('2 / 4')
            p.reload();enter(p);expect(p.locator('#city91-panel')).to_be_visible()
            expect(p.locator('#city91-resume')).to_be_visible()
            stage2_raw=raw(p);assert snap(p)['stage']=='ps_s2' and snap(p)['attempt']==json.loads(gate)['attempt']
            p.locator('#city91-restart').click();p.locator('#city91-cancel').click()
            assert raw(p)==stage2_raw
            p.locator('#city91-restart').click();p.locator('#city91-confirm').click();shield(p,3)
            assert snap(p)['attempt']!=json.loads(gate)['attempt']
            q=ctx.new_page();q.goto(url);enter(q);q.locator('#city91-resume').click();shield(q,3)
            opt(p,1);before=raw(p);q.locator('#btn-hold').click()
            expect(q.locator('#city91-panel')).to_be_visible();assert before==raw(p)
            p.evaluate('window.denied=true');p.locator('#btn-hold').click();expect(p.locator('#city91-panel')).to_be_visible()
            assert before==raw(p)
            p.reload();enter(p);p.locator('#city91-resume').click();shield(p,3)
            p.evaluate("(k)=>localStorage.setItem(k,'{bad')", KEY)
            p.reload();enter(p);expect(p.locator('#city91-panel')).to_be_visible()
            expect(p.locator('#city91-resume')).to_have_count(0);assert raw(p)=='{bad'
            assert not errors and not external,(errors,external)
            return "pass: restore, bilingual feedback, help, repeat, Cancel/Escape, recess, explicit resume, fence/ruling, confirmed restart, stale/denied/corrupt"
        finally:ctx.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('html',type=pathlib.Path);ap.add_argument('--before',type=pathlib.Path)
    ap.add_argument('--chrome',default=os.environ.get('CHROME_BIN'));args=ap.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=args.chrome,headless=True,args=["--no-sandbox"])
        print("Chromium",b.version,flush=True)
        for path,old in [(args.before,True),(args.html,False)]:
            if not path:continue
            for web in [True,False]:print(path.name,"Web 1280" if web else "file 390",run(b,path.resolve(),web,old),flush=True)
        b.close()

