"""Offline browser check for bilingual topic routes and restored warm-ups."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).parent.parent / 'standalone/Debate-Arena-v2.8.html').resolve().as_uri()
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width, english in [(390, False), (1280, True), (390, True), (1280, False)]:
        page = browser.new_page(viewport={'width':width, 'height':844})
        page.context.set_offline(True)
        page.set_default_timeout(3500)
        errors = []
        page.on('pageerror', lambda e: errors.append(e))
        page.goto(url)
        def click(selector):
            page.locator(selector).click()
        def card(key):
            click(f'[data-card="{key}"]')
        if english:
            click('#cover-lang-btn')
        click('#open-hub-btn')
        data=json.loads(page.locator('#club-data').text_content())
        assert page.locator('[data-motion]').count()==len(data['motions'])==9
        click('#school-debates summary')
        for motion in data['motions']:
            click(f'[data-motion="{motion["id"]}"]')
            lang = 0 if english else 1
            stance = motion['opponent']['claim'][lang]
            assert stance in page.locator('.club-talk').inner_text()
            assert page.locator('.club h2').inner_text().strip()
            assert ('Your claim' if english else '你的主张') in page.locator('.club').inner_text()
            def check_hand():
                for kind, group in [('e','evidence'), ('r','reasoning')]:
                    expected = sorted(c['id'] for c in data['cards'][group] if c['topic']==motion['id'])
                    actual = page.locator(f'[data-kind="{kind}"]').evaluate_all("els=>els.map(b=>b.dataset.card).sort()")
                    assert expected==actual and len(actual)==(3 if kind=='e' else 4)
            check_hand()
            click('#club-press')
            assert motion['opponent']['evidence'][lang] in page.locator('.club-talk').inner_text()
            first, bad, second = motion['combinations']
            if english:
                first, second = second, first
            card(bad['evidence'])
            card(first['reasoning'])
            click('#club-submit')
            assert page.locator('.club-error').count()
            feedback = page.locator('.club-error').inner_text()
            rejected = page.locator('[data-kind=e][aria-pressed=true]').inner_text()
            click('.club-retry')
            assert page.locator('[data-card]:focus').get_attribute('data-card') == bad['evidence']
            card(first['evidence'])
            assert page.locator('[data-kind=r][aria-pressed=true]').get_attribute('data-card') == first['reasoning']
            click('#btn-lang')
            assert page.locator('[data-card][aria-pressed=true]').count()==2
            click('#btn-lang')
            click('#club-submit')
            assert page.locator('.club details').count()==1
            check_hand()
            assert stance in page.locator('.club-talk').inner_text()
            card(first['evidence'])
            card(first['reasoning'])
            click('#club-submit')
            assert page.locator('.club-error').count()
            card(second['evidence'])
            click('#club-submit')
            assert page.locator('.club-error').count()
            mismatch = page.locator('.club-error').inner_text()
            card(second['reasoning'])
            click('#club-submit')
            assert page.locator('.club details').count()==2
            assert page.evaluate('document.body.scrollWidth<=innerWidth')
            click('.club details:first-of-type summary')
            history=page.locator('.club details').first.inner_text()
            assert stance in history and motion['opponent']['evidence'][lang] in history
            assert ('You' if english else '你') in history
            review = page.locator('.club-review')
            assert review.count() == 2
            assert feedback in review.first.inner_text() and rejected in review.first.inner_text()
            assert ('Changed the evidence' if english else '换了证据，保留推理') in review.first.inner_text()
            click('.club details:last-of-type summary')
            assert mismatch in review.last.inner_text()
            assert ('Kept the evidence' if english else '保留证据，换了推理') in review.last.inner_text()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if motion['id'] == 1:
                click('#btn-lang')
                assert feedback not in review.first.text_content()
                click('#btn-lang')
                assert feedback in review.first.text_content()
            kinds=['sound','strawman','slippery_slope','ad_hominem']
            for i in range(4):
                question=page.locator('#floor-round blockquote').inner_text()
                kind=next((k for k in kinds[1:] if motion['opponent'][k][lang]==question),'sound')
                assert kind==kinds[(motion['id']-1+i)%4]
                assert page.locator('#club-next').is_disabled()
                wrong=kinds[(kinds.index(kind)+1)%4]
                click(f'[data-floor="{wrong}"]')
                assert page.locator('#floor-round [role=alert]').inner_text()
                assert page.locator('#club-next').is_disabled()
                if i==0:
                    assert motion['id'] not in page.evaluate("JSON.parse(localStorage.getItem('debate28_club')||'[]')")
                    click('#btn-lang')
                    assert page.locator('#floor-round blockquote').inner_text()!=question
                    click('#btn-lang')
                click(f'[data-floor="{kind}"]')
                assert page.locator('#floor-round .ruling-note').inner_text()
                assert page.locator('#club-next').is_enabled()
                assert page.evaluate('document.body.scrollWidth<=innerWidth')
                if i<3:click('#floor-again')
            click('#club-menu')
        click('[data-motion="9"]')
        card(first['evidence'])
        card(first['reasoning'])
        click('#club-submit')
        assert page.locator('.club details').count() == 1
        assert not page.locator('.club-review').count()
        print(width,'9 debates complete', errors)
        page.reload()
        click('#open-hub-btn')
        assert '9/9' in page.locator('#hub-view').inner_text()
        click('#extras summary')
        click('#play-four')
        frame=page.frame_locator('#four-panel iframe')
        frame.locator('.choice').first.click()
        assert frame.locator('.choice').count()==3
        click('#four-panel button')
        topics=json.loads(page.locator('#arena-json').text_content())
        assert len(topics)==6
        for t in topics:
            if not page.locator('#extras').evaluate('el=>el.open'):
                click('#extras summary')
            click(f'[data-play-arena="{t["id"]}"]')
            click(f'[data-afal="{t["fallacy"]}"]')
            for c in t['cards']:
                if c['track']=='A':
                    click(f'[data-acid="{c["id"]}"]')
            click('#a-submit')
            click('#a-back-hub')
        print(width,'6 warm-ups complete',errors)
        assert not errors
        page.close()
    browser.close()
