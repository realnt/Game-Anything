"""Run offline with Python Playwright and Chrome, optionally pass width and en/zh."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, sys
url=(Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html').as_uri()
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome')
    for width,language in ([(int(sys.argv[1]),sys.argv[2])] if len(sys.argv)>2 else [(w,l) for w in [390,1280] for l in ['zh','en']]):
        page=browser.new_page(viewport=dict(width=width,height=844))
        page.context.set_offline(True)
        page.set_default_timeout(4500)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url)
        def hit(q):
            page.locator(q).click()
        if language=='en':hit('#cover-lang-btn')
        hit('#open-hub-btn')
        cases=json.loads(page.locator('#builtin-cases-json').text_content())
        assert len(cases)==6
        for c in cases:
            hit('[data-play-case="'+c['id']+'"]')
            hit('#btn-dismiss-clerk')
            for i,s in enumerate(c['stages']):
                target=next(j for j,x in enumerate(s['statements']) if x['id']==s['targetStatementId'])
                hit(f'[data-sidx="{target}"]')
                if s.get('counterForge'):
                    hit('#btn-hold')
                if width<768:hit('#btn-mob-ev')
                hit('[data-pres-ev="'+s['requiredEvidenceId']+'"]')
                if s.get('counterForge'):
                    combo=s['counterForge']['validCombos'][0]
                    for role in ['claim','evidence','reasoning']:
                        hit('[data-cid="'+combo[role]+'"]')
                    hit('#btn-submit-forge')
                assert page.evaluate('document.body.scrollWidth<=innerWidth'),(c['id'],i)
                hit('#btn-next-stage')
            if c==cases[0]:
                txt=page.locator('.rv-pair').inner_text()
                a=2 if '缺页' in txt or 'missing' in txt else 1 if '统一' in txt or 'Required' in txt else 0
                hit(f'[data-verdict="{a}"]')
                hit(f'[data-reason="{a}"]')
            assert page.locator('.diff-grid').count()>=4
            hit('#btn-to-hub-end')
            print(width,language,c['id'],'PASS',flush=True)
        assert not errors,errors
        page.close()
    browser.close()
