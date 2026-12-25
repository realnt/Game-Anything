"""Red/green coverage of Case 03's first ruling. Uses only isolated synthetic stores."""
import argparse
import json
import pathlib
import runpy

from playwright.sync_api import expect, sync_playwright

host = runpy.run_path(str(pathlib.Path(__file__).with_name('city-cross-checkpoint.py')))['host']
KEY, JOURNAL, BOOK = 'debate91_city_cross_v1', 'debate293_journal', 'debate29_book'
WIN = 'case_phantom_surge/ps_s1'


def run(browser, url, web, mode, legacy):
    mobile = not web
    with browser.new_context(viewport={'width': 390 if mobile else 1280, 'height': 844},
                             has_touch=mobile, reduced_motion='reduce') as ctx:
        if mobile: ctx.set_offline(True)
        ctx.add_init_script("""(() => {
            if(!['http:', 'file:'].includes(location.protocol))return;
            const J='debate293_journal',B='debate29_book', W='case_phantom_surge/ps_s1', mode=MODE;
            const put=Storage.prototype.setItem;
            if(!localStorage.getItem('qa-seeded')){
              const j={v:1,stats:{qa:{total:7}},first:{},history:{},flags:{qa:true},cases:{},extra:'keep'};
              const b={v:1,wins:['qa/old'],stamps:['qa/stamp'],built:[],extra:'keep'};
              if(mode==='already'){j.cases[W]=Array(5).fill({en:'Old text',zh:'旧文本'});b.wins.push(W)}
              for(const [k,v] of Object.entries({debate28_path_1:'1',debate28_path_2:'1',
                debate28_speed:'instant',debate28_lang:LANG,debate28_guide_seen:'1','qa-seeded':'1',
                [J]:JSON.stringify(j),[B]:JSON.stringify(b)}))put.call(localStorage,k,v);
            }
            window.arm=false;window.writes=[];
            Storage.prototype.setItem=function(k,v){
              if(!window.arm || this!==localStorage || ![J,B].includes(k))return put.call(this,k,v);
              window.writes.push(k);
              if(mode==='already'||mode==='deny-'+k)throw Error('synthetic pre-write denial');
              const r=put.call(this,k,v);
              if(mode==='after-'+k)throw Error('synthetic post-write uncertainty');
              return r;
            };
        })()""".replace('MODE',json.dumps(mode)).replace('LANG',json.dumps('zh' if mobile else 'en')))
        p=ctx.new_page(); errors=[]; p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(6500)
        p.goto(url)
        def enter():
            p.locator('#open-hub-btn').click();p.locator('[data-story="2"]').click()
        enter()
        if mobile and not legacy: p.locator('#city91-new').click()
        if mobile: p.locator('#btn-mob-ev').click()
        p.locator('[data-pres-ev="ev_sensors"]').click()
        state = lambda: p.evaluate("([J,B,K])=>[localStorage.getItem(J),localStorage.getItem(B),localStorage.getItem(K)]", [JOURNAL,BOOK,KEY])
        if mode=='stale':
            # Simulate another tab saving an unrelated result between reading the case and submitting.
            p.evaluate("([J,B])=>{for(const k of [J,B]){const x=JSON.parse(localStorage.getItem(k));x.extra='sibling edit';localStorage.setItem(k,JSON.stringify(x))}}",[JOURNAL,BOOK])
        if mode=='unknown':
            p.evaluate("(J)=>localStorage.setItem(J,JSON.stringify({v:2,keep:'new version'}))",JOURNAL)
        before=state()
        p.evaluate("window.arm=true"); p.locator('#present-submit').click()
        # Wait for either the success screen or actual recovery. Both are terminal observations.
        p.locator('#btn-next-stage:visible, #city91-panel[open]').first.wait_for()
        ok=p.locator('#btn-next-stage:visible').count()>0
        after=state();j,b,g=map(json.loads,after)
        assert g['phase']=='boundary',g
        writes=p.evaluate('window.writes')
        if legacy:
            assert mode in ['deny-'+JOURNAL, 'deny-'+BOOK] and ok
            assert (WIN in j['cases'], WIN in b['wins']) == ((False,True) if mode.endswith(JOURNAL) else (True,False))
            print('RED',mode,'showed Stage complete with journal=',WIN in j['cases'],'book=', WIN in b['wins'],flush=True)
            return
        if mode in ['ok','already','stale']:
            assert ok and WIN in j['cases'] and b['wins'].count(WIN)==1,(ok,j,b,writes)
            assert j['stats']['qa']['total']==7 and b['wins'][0]=='qa/old' and b['stamps']==['qa/stamp']
            assert j['extra']==b['extra']==('sibling edit' if mode=='stale' else 'keep')
            if mode=='already':assert writes==[] and after[:2]==before[:2],(writes,before,after)
            else:assert writes==[JOURNAL,BOOK],writes
        else:
            assert not ok and p.locator('#city91-resume').count()==0,(mode,ok,writes)
            expect(p.locator('#city91-back')).to_be_visible()
            if mode=='unknown':assert writes==[] and after[:2]==before[:2]
            else:
                outcomes={'deny-'+JOURNAL:(False,False),'after-'+JOURNAL:(True,False),
                          'deny-'+BOOK:(True,False),'after-'+BOOK:(True,True)}
                assert (WIN in j['cases'],WIN in b['wins'])==outcomes[mode],(mode,j,b)
                assert writes==([JOURNAL] if mode.endswith(JOURNAL) else [JOURNAL,BOOK]),writes
                assert j['extra']==b['extra']=='keep' and b['wins'][0]=='qa/old' and j['flags']['qa']
        # A same-page legacy ruling must keep the durable half, not serialize stale memory.
        if mode in ['deny-'+BOOK,'after-'+JOURNAL,'after-'+BOOK]:
            p.evaluate('window.arm=false')
            if mode=='after-'+JOURNAL:p.keyboard.press('Escape')
            else:p.locator('#city91-back').click()
            expect(p.locator('#city91-panel')).to_have_count(0)
            p.locator('#more-cases > summary').click()
            p.locator('[data-play-case="case_silent_locker"]').click()
            if mobile:p.locator('#btn-mob-ev').click()
            p.locator('[data-pres-ev="ev_sl_policy"]').click();p.locator('#present-submit').click()
            expect(p.locator('#btn-next-stage')).to_be_visible()
            jj,bb,gg=state();other='case_silent_locker/sl_s1'
            r1,r2=json.loads(jj),json.loads(bb)
            assert other in r1['cases'] and other in r2['wins'] and gg==after[2]
            del r1['cases'][other];r2['wins'].remove(other)
            assert r1==j and r2==b,(mode,j,b,r1,r2)
            after=state()
        elif mode=='unknown':
            p.locator('#city91-back').click();expect(p.locator('#city91-panel')).to_be_visible()
            assert state()==after
        # Entry after a fence can never replay or advertise the next, uncheckpointed phase.
        p.reload()
        if mode=='unknown':
            # A future ledger version is now protected before opening any case, not just Case 03.
            expect(p.locator('#ledger-boot-panel')).to_be_visible();p.keyboard.press('Escape')
            expect(p.locator('#ledger-boot-recheck')).to_be_visible()
        else:
            enter();expect(p.locator('#city91-panel')).to_be_visible()
        assert not p.locator('#city91-resume').count() and state()==after and not errors,(mode,errors)
        print('PASS',mode, 'file-ZH390' if mobile else 'Web-EN1280', writes,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('html',type=pathlib.Path);parser.add_argument('--chrome',required=True)
    parser.add_argument('--legacy',action='store_true');args=parser.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chrome,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            for web in [True,False]:
                with host(args.html.resolve(),web) as url:
                    modes=['deny-'+JOURNAL,'deny-'+BOOK]
                    if not args.legacy:modes += ['after-'+JOURNAL,'after-'+BOOK,'ok','already','stale','unknown']
                    for mode in modes:run(browser,url,web,mode,args.legacy)
        finally: browser.close()
