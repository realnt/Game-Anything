"""#59–62. Offline bilingual checks. Optionally pass an extracted release HTML."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

source = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'standalone/Debate-Arena-v2.8.html'


def check(page, width, language):
    errors=[]
    page.context.set_offline(True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(5000)
    loc=page.locator

    def hit(q):
        if width==390:
            loc(q).tap()
        else:
            loc(q).click()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), q
        assert not errors,errors

    page.goto(source.resolve().as_uri())
    page.evaluate("""()=>{
      localStorage.debate28_speed='instant';
      localStorage.debate29_book=JSON.stringify({v:1,wins:[],built:[],stamps:['case_half_hour_morning/clean']})
    }""")
    page.reload()
    if language=='en':
        hit('#cover-lang-btn')
    en=language=='en'
    assert loc('#cover-codex-label').inner_text()==('Fallacy Guide' if en else '谬误图鉴')
    hit('#cover-codex-btn')
    assert ('Fallacy Guide' if en else '逻辑谬误图鉴') in loc('#modal-title').inner_text()
    assert loc('#codex-q').get_attribute('aria-label')==('Search Fallacy Guide' if en else '搜索图鉴')
    loc('#codex-q').fill('Straw man' if en else '稻草人')
    assert loc('[data-flaw="strawman"]').is_visible()
    hit('#btn-close-modal')
    hit('#cover-settings-btn')
    assert loc('[data-spd]').all_inner_texts()==(['Normal','Fast','Instant'] if en else ['正常','快速','立即显示'])
    hit('#btn-close-modal')
    name=loc('#cover-player input')
    assert name.input_value()==('Shen Yan' if language=='en' else '沈言')
    custom='Alex' if language=='zh' else '小明'
    name.fill(custom)
    for _ in range(2):
        hit('#cover-lang-btn')
        assert name.input_value()==custom
    hit('#start-case1-btn')
    for step in ['guide','dismissed']:
        rect=loc('#dialogue-text').bounding_box()
        print(width,language,step,rect['y'],rect['height'])
        assert 0<=rect['y'] and rect['y']+rect['height']<=844
        if step=='guide':
            hit('#btn-dismiss-clerk')
    assert loc('#stage-col .portrait-label').last.get_attribute('aria-hidden')=='true'
    speaker=loc('#stage-col .speaker-tag').inner_text()
    assert loc('#stage-col .stage-box').aria_snapshot().count(speaker)==1
    if width==390:
        hit('#btn-mob-ev')
    hit('[data-pres-ev=ev_schedule_notice]')
    for key in ('Tab','Shift+Tab'):
        for _ in range(10):
            page.keyboard.press(key)
            assert page.evaluate("document.activeElement.matches('dialog.paper button')")
    assert page.evaluate("document.activeElement.closest('#present-confirm') !== null")
    assert loc('#quote-field').is_visible()
    for key in ('Tab','Shift+Tab'):
        page.keyboard.press(key)
        assert page.evaluate("document.activeElement.matches('dialog.paper button')")
    hit('[data-field="1"]')
    hit('#quote-field')
    hit('#btn-back-hub')
    assert not loc('#resume-vote').count()
    assert loc('[data-story="0"] .seal bdi').inner_text()==custom
    assert ('Fallacy Guide' if en else '图鉴') in loc('#btn-codex').inner_text()
    hit('#btn-codex')
    hit('#modal-body .ledger > summary')
    assert loc('#modal-body .ledger details summary bdi').inner_text()==custom
    hit('#btn-close-modal')
    hit('.lab-menu summary')
    hit('[data-lab="1"]')
    assert loc('.speaking bdi').inner_text()==custom
    hit('#btn-lang')
    assert loc('.speaking bdi').inner_text()==custom
    hit('#btn-lang')
    hit('#btn-back-hub')
    hit('[data-story="1"]')
    # #62. A misplaced ruling must guide sentence selection before evidence.
    for sentence in (0,1,3):
        hit(f'[data-q="{sentence}"]')
        for verdict in (0,1,2):
            hit(f'[data-rule="{verdict}"]')
            message=loc('.hearing .decision-feedback').inner_text()
            assert ('First select' if language=='en' else '请先选出') in message
            assert ('seating proposal' if language=='en' else '座位安排建议') in message if sentence==3 else ('count' if language=='en' else '人数') in message
            assert not any(k in message for k in ['跨天','标记','身份','across nights','mark','identif'])
            assert loc('.hearing .rv-label').inner_text().count('◆')==3
            assert loc('[data-q][aria-pressed=true]').get_attribute('data-q')==str(sentence)
            assert not loc('[data-compose]').count()
    hit('[data-q="2"]')
    assert not loc('.hearing .decision-feedback').count()
    hit('[data-rule="0"]')
    assert ('all week' if language=='en' else '一整周') in loc('.hearing .decision-feedback').inner_text()
    assert loc('.hearing .rv-label').inner_text().count('◆')==3
    page.evaluate("localStorage.debate28_path_3='1'")
    page.reload()
    hit('#open-hub-btn')
    hit('#resume-vote')
    for route in (0,1):
        hit(f'[data-inquiry="{route}"]')
        hit('[data-minute="0"]')
        assert f'{route+1}/2' in loc('.city-vote small').inner_text()
        hit('#btn-back-hub')
        if not route:
            page.reload()
            hit('#open-hub-btn')
            hit('#resume-vote')
    assert loc('[data-story="2"] .seal bdi').inner_text()==custom
    assert not errors,errors
    print(width,language,'PASS')


with sync_playwright() as pw:
    binary=os.getenv('CHROME_BIN')
    browser=pw.chromium.launch(**({'executable_path':binary} if binary else {'channel':'chrome'}))
    for width in (390,1280):
        for language in ('zh','en'):
            tab=browser.new_page(viewport=dict(width=width,height=844),has_touch=width==390)
            check(tab,width,language)
            tab.close()
    browser.close()
