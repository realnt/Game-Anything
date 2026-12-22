"""Offline checks for the homework pilot, attendance variants and evidence dependency."""
from playwright.sync_api import sync_playwright
from itertools import product
from pathlib import Path
from tempfile import TemporaryDirectory
import json
source = Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html'

def homework(page):
    page.locator('#school-debates summary').click()
    page.locator('[data-motion="1"]').click()
    page.locator('#pilot-start').click()
    # Exercise every triple through rendered buttons. Use real taps below for revision.
    for c,e,r in product(['cap','split','cause'],['log','work','poll'],['test','store','after']):
        accepted = (c,e,r) in [('cap','log','test'),('split','work','store')]
        result=page.evaluate("""ids=>{
          for(const id of ids){
            const buttons=[...document.querySelectorAll('[data-pick]')];
            if(buttons.length!==3) throw Error('Wrong hand size');
            buttons.find(b=>b.dataset.pick===id).click()
          }
          document.querySelector('#draft-submit').click()
          const won=!!document.querySelector('#draft-replay')
          if(won)document.querySelector('#draft-replay').click()
          else {
            if(!document.querySelector('.club-error'))throw Error('Missing feedback')
            document.querySelector('#draft-exit').click()
            document.querySelector('#pilot-start').click()
          }
          return won
        }""",[c,e,r])
        assert result==accepted,(c,e,r)
    for k in ['cap','poll','test']:
        page.locator(f'[data-pick="{k}"]').click()
    page.locator('#draft-submit').click()
    page.locator('#btn-lang').click()
    page.locator('[data-edit="1"]').click()
    page.locator('[data-pick="log"]').click()
    page.locator('#draft-submit').click()
    assert page.locator('#draft-replay').count()==1 and page.locator('.club details').count()==1
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    page.locator('#btn-lang').click()
    page.locator('#btn-back-hub').click()

def attendance(page):
    page.locator('#extras summary').click()
    page.locator('#play-four').click()
    g=page.frame_locator('#four-panel iframe')
    for n in range(3):
        g.locator('.choice').first.click()
        g.locator('.choice').filter(has_text='30').first.click()
        for k in ['03','04']:
            g.locator('.paper').filter(has_text=k).click()
            g.locator('dialog .go').click()
        g.locator('.desk .go').click()
        choices=g.locator('.choice')
        label=['20','same four','cannot identify'][n] if g.locator('html').get_attribute('lang')=='en' else ['20','同四人','还不知道'][n]
        choices.filter(has_text=label).first.click()
        assert choices.count()==1,(n,choices.all_inner_texts())
        choices.first.click()
        assert g.locator('.paper').count()==4
        if n<2:
            g.locator('.trail').click()
            g.locator('dialog .go').click()
    page.locator('#four-panel button').click()

def counterfactual(page,folder,en):
    raw=source.read_text('utf8')
    for variant in ['original','unseen','unchanged','removed']:
        start=raw.index('      "sessionsAdded"')
        end=raw.index('}',start)+1
        edited=raw if variant in ('original','unseen') else raw[:start]+'      "sessionsAdded":'+('null' if variant=='removed' else '{"pilot":0,"control":0}')+raw[end:]
        path=Path(folder)/(variant+'.html')
        path.write_text(edited,'utf8')
        page.goto(path.as_uri())
        if en:page.locator('#cover-lang-btn').click()
        if variant=='original':
            page.locator('#cover-settings-btn').click()
            page.locator('#observe-reason').check()
            page.locator('#btn-close-modal').click()
        page.locator('#start-case1-btn').click()
        if page.locator('#btn-dismiss-clerk').count():
            page.locator('#btn-dismiss-clerk').click()
        def present(name):
            if page.viewport_size['width']<768:page.locator('#btn-mob-ev').click()
            page.locator(f'[data-pres-ev="{name}"]').click()
            if page.locator('#present-submit').count(): page.locator('#present-submit').click()
            if page.locator('dialog.paper').count():
                scope = name == 'ev_schedule_notice'
                page.locator(f'[data-field="{int(scope)}"]').click()
                page.locator('#quote-field').click()
        present('ev_schedule_notice')
        assert page.locator('#stage-pill').inner_text()=='2 / 4'
        page.locator('[data-sidx="2"]').click()
        if variant=='unseen':
            assert page.locator('[data-pres-ev="ev_tutoring_schedule"]').count()==0
            present('ev_score_table')
            assert page.locator('[data-cid]').count()==0
            continue
        page.locator('#btn-hold').click()
        present('ev_tutoring_schedule')
        for suffix in ['c_ok','e_ok','r_ok']:
            page.locator(f'[data-cid="s2_{suffix}"]').click()
        if variant=='original':
            for wrong, correct in [('s2_c_over','s2_c_ok'),('s2_r_bad','s2_r_ok')]:
                page.locator(f'[data-cid="{correct}"]').click()
                page.locator(f'[data-cid="{wrong}"]').click()
                page.locator('#btn-submit-forge').click()
                assert page.locator('#stage-pill').inner_text()=='2 / 4' and not page.locator('.last-ruling[data-completed-index="1"]').count()
                page.locator('[data-observed="unclear"]').click()
                assert page.locator('#stage-pill').inner_text()=='2 / 4' and not page.locator('.last-ruling[data-completed-index="1"]').count()
                page.locator(f'[data-cid="{wrong}"]').click()
                page.locator(f'[data-cid="{correct}"]').click()
        page.locator('#btn-submit-forge').click()
        if variant=='original':
            assert page.locator('#stage-pill').inner_text()=='2 / 4' and not page.locator('.last-ruling[data-completed-index="1"]').count()
            page.locator('[data-observed="explained"]').click()
        assert (page.locator('#stage-pill').inner_text()=='3 / 4')==(variant=='original'),variant

with sync_playwright() as p, TemporaryDirectory() as folder:
    from os import environ
    b=p.chromium.launch(**({'executable_path':environ['CHROME_BIN']} if environ.get('CHROME_BIN') else {'channel':'chrome'}))
    for w,en in [(390,False),(1280,True),(390,True),(1280,False)]:
        page=b.new_page(viewport=dict(width=w,height=844))
        page.set_default_timeout(4500)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.context.set_offline(True)
        page.goto(source.as_uri())
        if en:page.locator('#cover-lang-btn').click()
        page.locator('#open-hub-btn').click()
        homework(page)
        attendance(page)
        print(w,en,'27 triples, revision, three registers passed',flush=True)
        counterfactual(page,folder,en)
        assert not errors,errors
        print(w,en,'evidence checks passed',flush=True)
        page.close()
    b.close()
