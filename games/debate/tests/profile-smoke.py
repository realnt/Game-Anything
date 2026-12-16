"""#56. Optionally pass extracted current HTML and prior HTML for an in-place offline upgrade."""
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html'


def exercise(page, width, lang, path):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.context.set_offline(True)
    page.set_default_timeout(5000)
    loc = page.locator
    def check():
        assert not errors, errors
        assert page.evaluate("""document.documentElement.scrollWidth<=innerWidth &&
        [...document.querySelectorAll('.player-edit,.signature,.seal,.archive,.margin-note,.club-topic')]
        .every(el=>!el.clientWidth || el.scrollWidth<=el.clientWidth+1)""")
    def hit(q):
        if width==390:
            loc(q).tap()
        else:
            loc(q).click()
        check()

    def read():
        return page.evaluate("JSON.parse(localStorage.debate_profile_v1)")
    def scores():
        return page.evaluate("Object.entries(localStorage).filter(([k])=>/debate29_book|debate293_journal|debate28_path_|debate29_daily_/.test(k)).sort()")

    if len(sys.argv)>2:
        path.write_bytes(Path(sys.argv[2]).read_bytes())
        page.goto(path.as_uri())
        assert not loc('#cover-player').count()
    else:
        path.write_bytes(source.read_bytes())
        page.goto(path.as_uri())
    page.evaluate("""()=>{
        localStorage.debate28_path_1='1';
        localStorage.debate29_book=JSON.stringify({v:1,wins:[],built:[],stamps:['case_half_hour_morning/clean']});
        localStorage.debate29_daily_20261214='3';
    }""")
    page.reload()
    hit('#start-case1-btn')
    if width==390:
        hit('#btn-mob-ev')
    hit('[data-pres-ev=ev_schedule_notice]')
    hit('#present-submit')
    hit('[data-field="1"]')
    hit('#quote-field')
    earned=scores()
    assert 'stage_1_scope' in str(earned)
    path.write_bytes(source.read_bytes())
    page.reload()
    assert earned==scores()
    name=loc('#cover-player input')
    assert name.input_value()=='沈言'
    hit('#cover-lang-btn')
    assert name.input_value()=='Shen Yan'
    if lang=='zh':
        hit('#cover-lang-btn')
    default=name.input_value()
    hit('#cover-player [data-look=boy]')
    assert loc('.cover-art [data-cast=boy] img').evaluate('async el=>{await el.decode();return el.naturalWidth>200}')
    name.fill('    ')
    name.blur()
    assert name.input_value()==default
    long=('晨星'*22 if lang=='zh' else 'W'*35)
    name.fill(long)
    assert name.input_value()==long[:16]
    page.reload()
    assert read()==dict(v=1,art='boy',name=long[:16])
    assert loc('#start-case1-btn').bounding_box()['y']<844
    hit('#open-hub-btn')
    assert loc('[data-story="0"] .seal bdi').inner_text()==long[:16]
    hit('#btn-codex')
    hit('#modal-body .ledger > summary')
    hit('#modal-body .ledger details summary')
    assert loc('#modal-body .ledger bdi').first.inner_text()==long[:16]
    hit('#btn-close-modal')
    hit('#school-debates summary')
    hit('[data-motion="1"]')
    hit('[data-kind=e]:first-of-type')
    hit('#btn-settings')
    custom='<img src=x>星&!'
    loc('#settings-player input').fill(custom)
    hit('#settings-player [data-look=hero]')
    hit('#btn-close-modal')
    assert loc('[data-kind=e][aria-pressed=true]').count()==1
    assert loc('.club .signature bdi').first.inner_text()==custom
    hit('#btn-lang')
    assert loc('.club .signature bdi').first.inner_text()==custom
    assert not loc('img[src=x]').count()
    assert scores()==earned
    page.reload()
    assert name.input_value()==custom and read()['art']=='hero'
    assert scores()==earned
    hit('#start-case1-btn')
    if width==390:
        hit('#btn-mob-ev')
    hit('[data-pres-ev=ev_schedule_notice]')
    hit('#present-submit')
    hit('[data-field="1"]')
    hit('#quote-field')
    assert loc('.margin-note bdi').inner_text()==custom
    hit('#btn-back-hub')
    hit('.lab-menu summary')
    hit('[data-lab="12"]')
    hit('[data-act=place0]')
    hit('[data-act=note0]')
    assert loc('.studio .signature bdi').inner_text()==custom
    check()
    print(width,lang,'profile PASS',flush=True)


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    binary=os.getenv('CHROME_BIN')
    browser=pw.chromium.launch(**({'executable_path':binary} if binary else {'channel':'chrome'}))
    for width in (390,1280):
        for language in ('zh','en'):
            tab=browser.new_page(viewport=dict(width=width,height=844),has_touch=width==390)
            exercise(tab,width,language,Path(tmp)/'Debate-Arena.html')
            tab.close()
    browser.close()
