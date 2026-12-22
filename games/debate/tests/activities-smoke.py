"""Offline integration and content checks for #42–#51. Set CHROME_BIN to override Chrome."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parents[1] / 'standalone/Debate-Arena-v2.8.html'


def exercise(page, width, lang):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.set_default_timeout(4500)
    page.context.set_offline(True)
    page.clock.install()
    page.goto(source.as_uri())
    loc = page.locator

    def check():
        assert not errors, errors
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

    def click(q):
        loc(q).click()
        check()

    def act(*keys):
        for key in keys:
            click(f'[data-act="{key}"]')

    def launch(i):
        click('.lab-menu summary')
        click(f'[data-lab="{i}"]')

    if lang == 'en':
        click('#cover-lang-btn')
    click('#start-case1-btn')
    click('#btn-mute')
    muted = page.evaluate("localStorage.debate28_muted")
    click('#btn-mute')
    click('#btn-mute')
    click('#btn-dismiss-clerk')
    click('#stage-col .ledger summary')
    click('#ask-lin')
    assert not loc('#ask-lin').count()
    if width < 768:
        click('#btn-mob-ev')
    click('[data-pres-ev="ev_schedule_notice"]')
    click('#quote-field')
    assert loc('.paper [role=status]').inner_text()
    click('[data-field="0"]')
    click('#quote-field')
    assert loc('.paper [role=status]').inner_text()
    loc('[data-field="1"]').press('Enter')
    click('#quote-field')
    assert loc('#shield-count').get_attribute('aria-label') == '3/3'
    if lang == 'en':
        assert loc('.zhou').get_attribute('data-beat') == '0'
        page.clock.fast_forward(850)
        assert loc('.zhou').get_attribute('data-beat') == '1'
        page.clock.fast_forward(900)
        assert loc('.zhou').get_attribute('data-beat') == '2'
    else:
        assert loc('.zhou').inner_text()
        assert not loc('.ink').evaluate('e=>e.getAnimations({subtree:true}).length')
    assert loc('#stage-pill').inner_text() == '2 / 4'
    assert loc('.last-ruling .ruling-revision').is_visible()
    assert loc('#ask-lin').is_disabled()
    page.reload()
    assert page.evaluate("localStorage.debate28_muted") == muted
    click('#open-hub-btn')
    click('#btn-codex')
    click('#modal-body .ledger > summary')
    click('#modal-body .ledger details summary')
    assert loc('#modal-body .ledger del').inner_text()
    click('#btn-close-modal')
    assert loc('[data-lab="3"]').is_disabled()
    # The main campaign suite covers earning this flag. Isolate the unlocked route.
    page.evaluate("localStorage.debate28_path_1='1'")
    page.reload()
    click('#open-hub-btn')
    launch(0)
    for i in range(4):
        act(i % 2, i)
        assert loc('mark').inner_text()
        assert loc('.studio .folio').count() == 4
        act('next')
    act('exit')
    launch(1)
    for i in range(4):
        act(i, 'next')
    act(0, 0)
    assert ('Agreement' if lang == 'en' else '达成协议') in loc('.studio').inner_text()
    act('again')
    for i in range(4):
        act(i, 'next')
    for names in [('Cousin', 'Grandma'), ('Cousin', 'Mum')]:
        for choice, name in enumerate(names, 1):
            act(choice)
            assert ('Stalemate' if lang == 'en' else '暂时搁置') in loc('.studio').inner_text()
            expected = name if lang == 'en' else {'Cousin':'表哥','Grandma':'奶奶','Mum':'妈妈'}[name]
            assert loc('.studio [role=status]').inner_text().startswith(expected)
            act('retry')
        act(0)
    assert ('Agreement' if lang == 'en' else '达成协议') in loc('.studio').inner_text()
    act('exit')
    launch(2)
    assert loc('.studio a').count() == 2
    act('next', 'pin0', 0, 'next', 'pin1', 1, 'next')
    assert '1633' in loc('.studio').inner_text()
    act('exit')
    launch(3)
    arrival = 'arrived' if lang == 'en' else '到校'
    assert all(v in loc('.studio .folio').inner_text() for v in ('07:30','08:00','16:30'))
    assert arrival in loc('[data-act="0"]').inner_text()
    act(0, 'defend', 'next', 1, 0, 'next')
    for key in range(3):
        text=loc(f'[data-act="{key}"]').inner_text()
        assert any(word in text for word in (('arriving later','later arrival') if lang=='en' else ('晚到校',)))
    act(2, 'defend', 'next')
    assert '5/9' in loc('.studio').inner_text()
    act('exit')
    launch(4)
    for i in range(5):
        # The side note has its own record. Pick the statement spanning both records.
        aside = loc('[data-act="p2"]').inner_text()
        target = 1 if aside in loc('[data-act="quote0"]').inner_text() else 0
        act('quote'+str(target))
        if i >= 3:
            act('p0')
        act('p1')
        # Judge from the authored record, independent of the order of the buttons.
        text = loc('[data-act="p1"]').inner_text()
        unknown = ['has not replied','尚未回应','missing','pending','unreported','unknown','缺失','遗失','待复核','未报','未知']
        false = ['reports no benefit','说没受益','Required','17 users','original','Prompt only','→ 28','night 20','必到','17 人','原创','只输入','夜间 20']
        answer = 2 if any(x in text for x in unknown) else 1 if any(x in text for x in false) else 0
        act(answer)
        assert '✓' in loc('.studio').inner_text(), text
        act('reward1' if i < 4 else 'next')
    assert '3/3' in loc('.studio').inner_text()
    act('again')
    for loss in range(3):
        act('quote0', 'p2', 0, 'reward2' if loss < 2 else 'next')
    assert ('Out of credibility' if lang == 'en' else '信誉耗尽') in loc('.studio').inner_text()
    act('exit')
    launch(5)
    act('start')
    assert loc('.studio button').count() == 6
    for _ in range(6):
        loc('.studio button').first.click()
    page.clock.fast_forward(61000)
    assert loc('[data-act=again]').is_visible()
    best = page.evaluate('localStorage.debate29_best')
    assert best is not None
    act('exit')
    launch(6)
    act('00', '10', 'submit')
    assert '3/3' in loc('.studio input').input_value()
    act('practice', '02', '12', 'submit', 'yesterday', '00', '10', 'submit')
    assert not loc('.studio input').count()
    page.reload()
    click('#open-hub-btn')
    launch(6)
    assert '3/3' in loc('.studio input').input_value()
    assert page.evaluate('localStorage.debate29_best') == best
    # Isolate a Rush miss after a scored Daily. Review must leave the scored hand intact.
    daily = "Object.entries(localStorage).filter(([k])=>k.startsWith('debate29_daily_')).sort()"
    scored = page.evaluate(daily)
    page.evaluate("localStorage.removeItem('debate293_journal')")
    page.reload()
    click('#open-hub-btn')
    launch(5)
    act('start')
    journal = 'JSON.parse(localStorage.debate293_journal).stats'
    for _ in range(25):
        original = loc('.studio .folio').first.inner_text()
        act('ok')
        pending = [k for k, v in page.evaluate(journal).items() if 'due' in v]
        if pending:
            break
    assert len(pending) == 1
    pattern = pending[0]
    before = page.evaluate(journal)[pattern]
    page.clock.fast_forward(61000)
    page.reload()
    click('#open-hub-btn')
    launch(5)
    act('review', 'begin')
    assert loc('.studio .folio').first.inner_text() != original
    if loc('[data-act="family0"]').count():
        act('family0')
    act(pattern)
    after = page.evaluate(journal)[pattern]
    assert after['right'] == before['right'] + 1 and 'due' not in after
    assert scored and scored == page.evaluate(daily)
    check()
    print(width, lang, 'PASS', flush=True)


with sync_playwright() as pw:
    path = os.getenv('CHROME_BIN')
    browser = pw.chromium.launch(**({'executable_path': path} if path else {'channel': 'chrome'}))
    for width in (390, 1280):
        for lang in ('zh', 'en'):
            tab = browser.new_page(viewport=dict(width=width, height=844),
                                   reduced_motion='reduce' if lang == 'zh' else 'no-preference')
            exercise(tab, width, lang)
            tab.close()
    browser.close()
