"""Offline tests for all three Case 02 registers, retry protection and campaign progression."""
from pathlib import Path
from playwright.sync_api import sync_playwright
url=(Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html').as_uri()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    for w,en in [(390,False),(1280,True),(390,True),(1280,False)]:
        g=b.new_page(viewport={'width':w,'height':844})
        errors=[]
        g.on('pageerror',lambda e:errors.append(str(e)))
        g.context.set_offline(True)
        g.set_default_timeout(5000)
        g.goto(url)
        def click(q):
            g.locator(q).click()
        if en:click('#cover-lang-btn')
        click('#open-hub-btn')
        click('[data-story="1"]')
        for run,v in enumerate([1,2,0,0]):
            assert g.locator('[data-rule="0"]').inner_text()==("Accept the claim" if en else "认可原话")
            click('[data-q="2"]')
            click('[data-rule="0"]')
            assert not g.locator('[data-compose]').count()
            click('#ask')
            click('[data-file="key"]')
            click('[data-file="register"]')
            assert g.locator('.entry').count()==5
            assert g.evaluate('document.body.scrollWidth<=innerWidth')
            click(f'[data-rule="{(v+1)%3}"]')
            for k in ['claims','facts','reasons']:
                click(f'[data-compose="{k}{v}"]')
            click('#argue')
            assert g.locator('[role=alert]').count()==1
            click('#argue')
            assert g.locator('.hearing .rv-label').inner_text().count('◆')==2
            click('#revise')
            click(f'[data-rule="{v}"]')
            click('#btn-lang')
            assert g.locator('[data-compose][aria-pressed=true]').count()==3
            click('#btn-lang')
            click('#argue')
            click('[data-plan="2"]')
            click('[data-plan="1"]' if v or run==3 else '[data-plan="0"]')
            assert g.locator('#next-city').count()==1
            assert f'{run+1}/4' in g.locator('#ending-list').inner_text()
            assert g.evaluate('document.body.scrollWidth<=innerWidth')
            shields=g.locator('.hearing .rv-label').inner_text()
            click('#quick-check summary')
            assert g.locator('[data-practice="2"]').inner_text()==('Reserve judgment' if en else '暂缓判断')
            click('[data-practice="0"]')
            assert ('Try again' if en else '再想想') in g.locator('#quick-check [role=status]').inner_text()
            click('[data-practice="1"]' if v==1 else '[data-practice="2"]')
            assert ('Correct.' if en else '判断正确') in g.locator('#quick-check [role=status]').inner_text()
            assert g.locator('.hearing .rv-label').inner_text()==shields
            if v:click('#new-file')
            elif run==2:click('#retry-same')
        click('#next-city')
        assert '3' not in g.locator('#stage-pill').inner_text()
        assert g.locator('#btn-hold').is_visible()
        g.reload()
        assert g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('debate28_end_')).length")==4
        assert not errors,errors
        print(w,en,'PASS',flush=True)
        g.close()
    b.close()
