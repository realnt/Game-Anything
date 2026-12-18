"""Offline tests for all three Case 02 registers, retry protection and campaign progression."""
from pathlib import Path
from os import environ
from playwright.sync_api import sync_playwright
url=environ.get('DEBATE_URL',(Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html').as_uri())
with sync_playwright() as p:
    chromium=environ.get('CHROME_BIN')
    b=p.chromium.launch(executable_path=chromium) if chromium else p.chromium.launch(channel='chrome')
    for w,en in [(390,False),(1280,True),(390,True),(1280,False)]:
        g=b.new_page(viewport={'width':w,'height':844})
        errors=[]
        g.on('pageerror',lambda e:errors.append(str(e)))
        g.context.set_offline(url.startswith('file:'))
        g.set_default_timeout(5000)
        g.goto(url)
        def click(q):
            g.locator(q).click()
        if en:click('#cover-lang-btn')
        click('#open-hub-btn')
        click('[data-story="1"]')
        for run,v in enumerate([1,2,0,0]):
            assert g.locator('[data-rule="0"]').inner_text()==("Accept the claim" if en else "认可原话")
            assert ('provisional verdicts' if en else '试选判断') in g.locator('.shield-start').inner_text()
            click('[data-q="2"]')
            click('[data-rule="0"]')
            assert not g.locator('[data-compose]').count()
            panel=g.locator('.hearing .decision-feedback')
            assert ('No credibility shield lost' if en else '不扣信誉盾') in panel.locator('.shield-result.free').inner_text()
            assert '3/3' in panel.inner_text()
            click('#ask')
            click('[data-file="key"]')
            click('[data-file="register"]')
            assert g.locator('.entry').count()==5
            assert g.evaluate('document.body.scrollWidth<=innerWidth')
            click(f'[data-rule="{(v+1)%3}"]')
            for k in ['claims','facts','reasons']:
                click(f'[data-compose="{k}{v}"]')
            click('#argue')
            assert panel.count()==1
            assert '2/3' in panel.locator('.shield-result.spent').inner_text()
            assert g.locator('#decision-announcement').text_content() == panel.inner_text().strip()
            assert not panel.locator('[role=status], [role=alert]').count()
            click('#argue')
            assert g.locator('.hearing .rv-label').inner_text().count('◆')==2
            assert '2/3' in panel.locator('.shield-result.repeat').inner_text()
            click('#btn-lang')
            assert ('相同的提交不再扣信誉盾' if en else 'Same submission') in panel.inner_text()
            assert g.locator('#decision-announcement').text_content() == ''
            click('#btn-lang')
            click('#revise')
            assert not panel.count()
            assert g.locator('#decision-announcement').text_content() == ''
            click(f'[data-rule="{v}"]')
            click('#btn-lang')
            assert g.locator('[data-compose][aria-pressed=true]').count()==3
            click('#btn-lang')
            click('#argue')
            click('[data-plan="2"]')
            assert '1/3' in panel.locator('.shield-result.spent').inner_text()
            click('[data-plan="1"]' if v or run==3 else '[data-plan="0"]')
            assert g.locator('#next-city').count()==1
            assert not panel.count()
            assert g.locator('#decision-announcement').text_content() == ''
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
