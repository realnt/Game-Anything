"""Run offline with Python Playwright and Chrome, optionally pass width and en/zh."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, sys, os
url=(Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html').as_uri()
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['CHROME_BIN']} if os.environ.get('CHROME_BIN') else {'channel':'chrome'}))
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
        assert not page.locator('#resume-vote').count()
        cases=json.loads(page.locator('#builtin-cases-json').text_content())
        assert len(cases)==6
        assert page.locator('#hub-view .hub-group:not([open])').count()==2
        assert page.locator('#extras').evaluate('el=>!el.open')
        assert page.locator('.suggested').get_attribute('data-story')=='0'
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        hit('#btn-codex')
        assert page.locator('.flaw-family').count()==4
        assert page.locator('[data-flaw]').count()==8
        assert page.locator('#codex-items').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        hit('#btn-close-modal')
        hit('#more-cases summary')
        for c in cases:
            hit('[data-play-case="'+c['id']+'"]')
            if c==cases[0]:
                assert page.locator('.clerk-guide').is_visible()
                hit('#btn-hold')
                assert not page.locator('.clerk-guide').count()
                hit('#btn-settings')
                hit('#restore-guide')
                hit('#btn-close-modal')
                hit('#btn-dismiss-clerk')
            else:
                assert not page.locator('#btn-dismiss-clerk').count()
            for i,s in enumerate(c['stages']):
                tabs=page.locator('[data-sidx]')
                assert tabs.all_inner_texts()==[f"{j+1}. {stmt['tabTitle'][language]}" for j,stmt in enumerate(s['statements'])]
                assert tabs.first.get_attribute('aria-pressed')=='true'
                assert tabs.evaluate_all('els=>els.every(e=>e.getBoundingClientRect().height>=44)')
                assert page.locator('#stage-pill').inner_text()==f'{i+1} / 4'
                assert page.locator('#shield-count').get_attribute('aria-label')=='3/3'
                if s['id']=='ps_s3':
                    words='日间销售额肯定也下降' if language=='zh' else 'Daytime sales must have fallen'
                    matches=[j for j,x in enumerate(s['statements']) if words in x['text'][language]]
                    assert len(matches)==1
                    target=matches[0]
                else:
                    target=next(j for j,x in enumerate(s['statements']) if x['id']==s['targetStatementId'])
                hit(f'[data-sidx="{target}"]')
                assert tabs.nth(target).get_attribute('aria-pressed')=='true' and page.locator('[data-sidx][aria-pressed=true]').count()==1
                if s.get('counterForge'):
                    hit('#btn-hold')
                if width<768:hit('#btn-mob-ev')
                hit('[data-pres-ev="'+s['requiredEvidenceId']+'"]')
                if page.locator('#present-submit').count(): hit('#present-submit')
                if page.locator('dialog.paper').count():
                    if page.locator('#joint-title').count():
                        page.locator('[data-field="2"]').click()
                        page.locator('[data-field="0"]').click()
                        page.locator('#quote-field').click()
                        assert page.locator('.paper [role=status]').inner_text() != '2/2'
                        page.locator('[data-field="1"]').click()
                    else:
                        scope = s['requiredEvidenceId'] == 'ev_schedule_notice'
                        page.locator(f'[data-field="{int(scope)}"]').click()
                    page.locator('#quote-field').click()
                if s.get('counterForge'):
                    combo=s['counterForge']['validCombos'][0]
                    for role in ['claim','evidence','reasoning']:
                        hit('[data-cid="'+combo[role]+'"]')
                    hit('#btn-submit-forge')
                assert page.evaluate('document.body.scrollWidth<=innerWidth'),(c['id'],i)
                recap=page.locator(f'.last-ruling[data-completed-index="{i}"]')
                assert recap.locator('.ruling-revision').inner_text()==s['recordDiff']['revised'][language]
                assert not page.locator('#btn-next-stage,.shout-overlay').count()
                assert page.evaluate("""()=>{let e=document.activeElement,b=e.getBoundingClientRect(), h=document.querySelector('header.topbar').getBoundingClientRect();return b.top>=h.bottom-1 && b.top<innerHeight}""")
                if i<3: assert page.locator('#stage-arrival').evaluate('e=>document.activeElement===e')
                recap.locator('summary').click()
                ev=next(x for x in c['evidence'] if x['id']==s['requiredEvidenceId'])
                assert ev['title'][language] in recap.inner_text() and s['recordDiff']['original'][language] in recap.inner_text()
                assert recap.locator('.ruling-note p').inner_text().strip()
                recap.locator('summary').click()
                if i<3: assert page.locator('#shield-count').get_attribute('aria-label')=='3/3'
            if c==cases[0]:
                # Finish the new hearing and still play the distinct workshop exercise.
                assert not page.locator('#btn-to-hub-end').count()
                hit('[data-policy-stance="oppose_now"]');hit('#policy-next')
                hit('[data-policy-record="ev_lunch_arrival_survey"]');hit('#policy-next')
                hit('[data-policy-reason="ask-before-extending"]');hit('#policy-submit')
                assert page.locator('.policy-result').is_visible()
                hit('#policy-practice')
                txt=page.locator('.rv-pair').inner_text()
                a=2 if '缺页' in txt or 'missing' in txt else 1 if '统一' in txt or 'Required' in txt else 0
                hit(f'[data-verdict="{a}"]')
                hit(f'[data-reason="{a}"]')
            assert page.locator('.diff-grid').count()>=4
            assert page.locator('.diff-grid + .ruling-note').count()==4
            if c['id']=='case_phantom_surge':
                # #61. Leave before voting and resume after a cold start.
                assert page.locator('[data-inquiry="0"]').is_visible()
                # #74. The player should know the limits of each option, not the outcome.
                def check_inquiries():
                    choices=page.locator('.city-vote [data-inquiry]')
                    assert choices.count()==2
                    audit,shift=choices.all_inner_texts()
                    for text,phrases in [
                        (audit,('一周后','看不到现场') if language=='zh' else ('for a week','not what happened at the gate')),
                        (shift,('当天','仅限这个早高峰') if language=='zh' else ('that day','only for that morning rush'))
                    ]:
                        assert all(phrase in text for phrase in phrases),text
                        assert '90' not in text and '10' not in text,text
                    assert page.evaluate('document.body.scrollWidth<=innerWidth')
                check_inquiries()
                saved=page.evaluate("localStorage.debate29_book")
                hit('#btn-to-hub-end')
                assert page.locator('#resume-vote').is_visible()
                page.reload()
                hit('#open-hub-btn')
                assert not page.locator('#more-cases').evaluate('el=>el.open')
                hit('#more-cases summary')
                hit('#resume-vote')
                assert not page.locator('#trial-view').is_visible()
                check_inquiries()
                hit('[data-inquiry="0"]')
                for route in range(2):
                    for answer in [1,2]:
                        hit(f'[data-minute="{answer}"]')
                        assert page.locator('.city-vote [role=alert]').inner_text()
                        assert not page.locator('#city-outcome').count()
                    hit('#btn-lang')
                    assert page.locator('[data-minute="2"]').get_attribute('aria-pressed')=='true'
                    hit('#btn-lang')
                    hit('[data-minute="0"]')
                    assert page.locator('#city-outcome').is_visible()
                    assert f'{route+1}/2' in page.locator('.city-vote small').inner_text()
                    assert page.evaluate('document.body.scrollWidth<=innerWidth')
                    if route==0:hit('#city-again')
                assert page.evaluate("['0','1'].every(i=>localStorage.getItem('debate28_city_'+i)==='1')")
                hit('#btn-back-hub')
                hit('#resume-vote')
                hit('[data-inquiry="1"]')
                hit('[data-minute="0"]')
                assert '2/2' in page.locator('.city-vote small').inner_text()
                assert page.evaluate("localStorage.debate29_book")==saved
                hit('#btn-back-hub')
                hit('[data-story="2"]')
                assert page.locator('#stage-pill').inner_text()=='1 / 4'
                hit('#btn-back-hub')
            else:
                hit('#btn-to-hub-end')
            assert page.locator('[data-play-case="'+c['id']+'"] .seal').count() or c not in (cases[0],cases[3])
            print(width,language,c['id'],'PASS',flush=True)
        page.reload()
        hit('#open-hub-btn')
        assert page.locator('[data-story="0"] .seal').count() >= 1
        assert page.locator('[data-story="2"] .seal').count() == 2
        assert page.evaluate('JSON.parse(localStorage.debate29_book).wins.length') == 24
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        page.close()
    browser.close()
