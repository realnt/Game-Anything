"""Verify #55 offline. Pass a standalone HTML path to check an extracted release."""
import json
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'standalone/Debate-Arena-v2.8.html'


def check(page, width, lang):
    errors, seen = [], {}
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.context.set_offline(True)
    page.set_default_timeout(5000)
    page.goto(source.resolve().as_uri())
    if lang == 'en':
        page.click('#cover-lang-btn')

    def expect(*ids):
        active = page.locator('.cast:visible')
        assert active.evaluate_all('els=>els.map(e=>e.dataset.cast)') == list(ids), ids
        for key in ids:
            el = page.locator(f'[data-cast="{key}"]:visible img')
            src = el.evaluate('async e=>{await e.decode();return e.naturalWidth>100 && e.src}')
            assert src and src.startswith('data:image/webp;base64,'), key
            assert seen.setdefault(key, src) == src
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), ids
        assert not errors, errors

    def hub():
        page.reload()
        page.click('#open-hub-btn')

    expect('hero')
    assert page.evaluate("""() => {
        const r = document.querySelector('.cover-main-title').getBoundingClientRect();
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).id==='cover-main-title'
            && document.querySelector('#start-case1-btn').getBoundingClientRect().bottom <= innerHeight;
    }""")
    cases = json.loads(page.locator('#builtin-cases-json').text_content())
    for case in cases:
        hub()
        page.click('#more-cases summary')
        page.click('[data-play-case="'+case['id']+'"]')
        partner = ['lin'] if case['rivalId'] == 'dean' else []
        expect('chair' if case['track'] == 'school' else 'judge', case['rivalId'], *partner)
    for selector in ['[data-story="1"]', '[data-motion="1"]']:
        hub()
        page.click('#school-debates summary')
        page.click(selector)
        expect('chen')
    hub()
    page.click('#extras summary')
    page.locator('[data-play-arena]').first.click()
    expect('chair', 'arena')
    hub()
    page.click('.lab-menu summary')
    page.click('[data-lab="1"]')
    for i, name in enumerate(['grandma', 'dad', 'mum', 'cousin']):
        expect(name)
        page.click(f'[data-act="{i}"]')
        page.click('[data-act="next"]')
    assert len(set(seen.values())) == 16
    print(width, lang, '16 distinct portraits PASS')


with sync_playwright() as pw:
    path = os.getenv('CHROME_BIN')
    browser = pw.chromium.launch(**({'executable_path': path} if path else {'channel': 'chrome'}))
    for width in (390, 1280):
        for lang in ('zh', 'en'):
            page = browser.new_page(viewport=dict(width=width, height=844))
            check(page, width, lang)
            page.close()
    browser.close()
