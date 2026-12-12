"""Offline browser check for bilingual topic routes and restored warm-ups."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).parent.parent / 'standalone/Debate-Arena-v2.8.html').resolve().as_uri()
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width, english in [(390, False), (1280, True)]:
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
        for motion in data['motions']:
            click(f'[data-motion="{motion["id"]}"]')
            click('#club-press')
            first, bad, second = motion['combinations']
            if english:
                first, second = second, first
            card(bad['evidence'])
            card(first['reasoning'])
            click('#club-submit')
            assert page.locator('.club-error').count()
            card(first['evidence'])
            click('#btn-lang')
            assert page.locator('[data-card][aria-pressed=true]').count()==2
            click('#btn-lang')
            click('#club-submit')
            assert page.locator('.club details').count()==1
            card(first['evidence'])
            card(first['reasoning'])
            click('#club-submit')
            assert page.locator('.club-error').count()
            card(second['evidence'])
            click('#club-submit')
            assert page.locator('.club-error').count()
            card(second['reasoning'])
            click('#club-submit')
            assert page.locator('.club details').count()==2
            assert page.evaluate('document.body.scrollWidth<=innerWidth')
            click('#club-menu')
        print(width,'9 debates complete', errors)
        page.reload()
        click('#open-hub-btn')
        assert '9/9' in page.locator('#hub-view').inner_text()
        click('#play-four')
        frame=page.frame_locator('#four-panel iframe')
        frame.locator('.choice').first.click()
        assert frame.locator('.choice').count()==3
        click('#four-panel button')
        topics=json.loads(page.locator('#arena-json').text_content())
        assert len(topics)==6
        for t in topics:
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
