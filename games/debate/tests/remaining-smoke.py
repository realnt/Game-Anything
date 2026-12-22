"""Offline browser regressions for 2.9.3. Optional argv[1] is an extracted release HTML."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'standalone/Debate-Arena-v2.8.html'


def check(p, w, lang):
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.context.set_offline(True)
    p.set_default_timeout(4000)
    p.goto(src.resolve().as_uri())
    loc = p.locator
    key = p.keyboard.press

    def clean():
        assert not errors, errors
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')

    def click(q):
        if w == 390:
            loc(q).tap()
        else:
            loc(q).click()
        clean()

    def act(*steps):
        for step in steps:
            click(f'[data-act="{step}"]')

    def hub():
        p.reload()
        click('#open-hub-btn')

    def lab(i):
        hub()
        click('.lab-menu summary')
        click(f'[data-lab="{i}"]')

    def memory():
        return p.evaluate('JSON.parse(localStorage.debate293_journal)')

    def enter(q):
        for _ in range(60):
            if loc(q+':focus').count():
                key('Enter')
                clean()
                return
            key('Tab')
        raise AssertionError(q)

    if lang == 'en':
        click('#cover-lang-btn')
    for btn in ['#cover-settings-btn', '#cover-codex-btn']:
        enter(btn)
        assert p.get_by_role('dialog').count() == 1 and loc('#modal-title').inner_text()
        loc('#btn-close-modal:focus').wait_for(state='attached')
        key('Shift+Tab')
        loc('#modal-backdrop :focus').wait_for(state='attached')
        key('Tab')
        loc('#btn-close-modal:focus').wait_for(state='attached')
        for tool in ['#m-run-tests', '#m-json-area', '#m-export-log', '[name=abm]']:
            assert not loc(tool).first.is_visible()
        key('Escape')
        assert loc(btn+':focus').count()
    enter('#open-hub-btn')
    enter('#school-debates summary')
    enter('[data-motion="1"]')
    motion = json.loads(loc('#club-data').text_content())['motions'][0]
    for combo in [motion['combinations'][0], motion['combinations'][2]]:
        enter('[data-card="'+combo['evidence']+'"]')
        loc('[data-kind=r]:focus').wait_for(state='attached')
        enter('[data-card="'+combo['reasoning']+'"]')
        loc('#club-submit:focus').wait_for(state='attached')
        key('Enter')
    enter('[data-floor=sound]')
    loc('#club-next:focus').wait_for(state='attached')
    key('Enter')
    loc('[data-kind=e]:focus').wait_for(state='attached')
    p.reload()
    click('#start-case1-btn')
    assert loc('.clerk-guide').count()
    p.reload()
    click('#start-case1-btn')
    assert not loc('.clerk-guide').count()
    click('#btn-settings')
    click('#restore-guide')
    click('#btn-close-modal')
    assert loc('.clerk-guide').is_visible()
    click('[data-lead="1"]')
    assert loc('#ask-lin').is_visible()
    click('.partner-art')
    assert '开庭' not in loc('#stage-col').inner_text()
    click('#btn-hold')
    pressed = loc('#audience').inner_text()
    if w == 390:
        click('#btn-mob-ev')
    click('[data-pres-ev="ev_score_table"]')
    click('[data-field="0"]')
    click('#quote-field')
    presented = loc('#audience').inner_text()
    assert pressed != presented
    if w == 390:
        click('#btn-mob-ev')
    click('[data-pres-ev="ev_schedule_notice"]')
    loc('[data-field="1"]').press('Enter')
    loc('#quote-field').press('Enter')
    assert presented == loc('#audience').inner_text()
    assert loc('#stage-pill').inner_text() == '2 / 4'
    assert ('monitor' if lang == 'en' else '值日生') in loc('#dialogue-box').inner_text()
    first = memory()['first']['hasty_generalization']
    lab(1)
    for i in range(4):
        act(i, 'next')
    act(2)
    assert memory()['flags']['dinner'] == 'grandma'
    lab(11)
    assert loc('[data-cast=grandma]:visible').count()
    act(2, 0)
    lab(1)
    for i in range(4):
        act(i, 'next')
    act(0, 0)
    lab(11)
    assert loc('[data-cast=dad]:visible').count()
    act(0)
    lab(2)
    act('next', 'pin0', 0, 'next', 'pin1', 1, 'next')
    assert loc('.studio .archive del').count() == 2
    act('history', 'next', 'pin0', 0, 'next', 'pin1', 1, 'next')
    assert loc('.studio .archive del').count() == 2
    hub()
    click('#btn-codex')
    assert loc('#modal-body .ledger del').count() == 5
    assert memory()['first']['hasty_generalization'] == first
    click('[data-practice="strawman"]')
    act('begin', 'family0')
    prompt = loc('.studio .folio').first.inner_text()
    act('slippery_slope')
    assert memory()['stats']['strawman']['due']
    lab(7)
    act('begin', 'family0')
    assert loc('.studio .folio').first.inner_text() != prompt
    act('strawman')
    assert not memory()['stats']['strawman'].get('due')
    lab(8)
    for i in range(8):
        act(3, 0, 2)
        assert loc('mark').count() == 1
        act('next')
    assert '8/8' in loc('.studio').inner_text()
    act('bridge', 0, 1, 2)
    assert '✓' in loc('.studio').inner_text()
    lab(12)
    act('place0', 'note1', 'note0', 'attend')
    assert ('Notebook' if lang == 'en' else '笔记') in loc('#stage-col').inner_text()
    lab(10)
    act('quote0', 'p0', 'p1', 2, 'next', 'again')
    assert loc('[data-act=quote1]').is_visible()
    p.evaluate("localStorage.debate28_path_2='1'")
    lab(3)
    assert ('Four' if lang == 'en' else '四人') in loc('.studio').inner_text()
    act(0, 'defend', 'next', 1, 0, 'next', 2, 'defend', 'next')
    assert '5/9' in loc('.studio').inner_text()
    clean()
    print(w, lang, 'PASS')


with sync_playwright() as pw:
    chrome = os.getenv('CHROME_BIN')
    b = pw.chromium.launch(**({'executable_path': chrome} if chrome else {'channel': 'chrome'}))
    for width in [390, 1280]:
        for language in ['zh', 'en']:
            tab = b.new_page(viewport=dict(width=width, height=844), has_touch=width == 390)
            check(tab, width, language)
            tab.close()
    b.close()
