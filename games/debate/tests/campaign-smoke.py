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
        for v in [1,2,0]:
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
            click('[data-plan="1"]' if v else '[data-plan="0"]')
            assert g.locator('#next-city').count()==1
            if v:click('#new-file')
        click('#next-city')
        assert '3' not in g.locator('#stage-pill').inner_text()
        assert g.locator('#btn-hold').is_visible()
        assert not errors,errors
        print(w,en,'PASS',flush=True)
        g.close()
    b.close()
