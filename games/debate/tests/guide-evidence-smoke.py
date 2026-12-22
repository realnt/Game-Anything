"""#96. Run against a built web URL or a disconnected offline HTML using DEBATE_URL."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

url = os.environ.get('DEBATE_URL', Path('dist-offline/OPEN_ME.html').resolve().as_uri())
offline = url.startswith('file:')


def exercise(browser, width, en):
    p = browser.new_page(viewport={'width': width, 'height': 844}, has_touch=width == 390)
    p.context.set_offline(offline)
    p.set_default_timeout(6500)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(url)
    loc = p.locator

    def hit(q):
        if width == 390:
            loc(q).tap()
        else:
            loc(q).focus()
            loc(q).press('Enter')

    def state():
        return p.evaluate("localStorage.getItem('debate293_journal')")

    def open_guide():
        hit('#cover-codex-btn')

    def row(k):
        return loc(f'[data-flaw="{k}"] .guide-evidence').inner_text()

    if en:
        hit('#cover-lang-btn')
    start = state()
    open_guide()
    assert loc('[data-practice]').count() == 8
    assert ('not attempted' if en else '尚未作答') in row('strawman')
    assert '???' not in row('strawman')
    loc('#codex-q').fill('straw')
    assert loc('[data-practice="strawman"]').is_visible()
    assert state() == start
    hit('#btn-close-modal')

    # Old records: a ruled but deliberately unmapped story stage; a correct
    # historical practice answer with no support metadata. Neither proves mastery.
    p.evaluate("""() => {
      localStorage.debate29_book=JSON.stringify({v:1,wins:['case_half_hour_morning/stage_3_signup'],built:[],stamps:[]});
      localStorage.debate293_journal=JSON.stringify({v:1,stats:{strawman:{right:1,total:2,due:'floor'}},first:{},history:{},flags:{},cases:{}});
    }""")
    p.reload()
    old = json.loads(state())
    open_guide()
    assert ('Cue status not recorded: 2' if en else '未记录提示情况：2') in row('strawman')
    assert loc('.guide-evidence').count() == 8
    assert not any(('1 ruled record' if en else '1 条已裁定记录') in s
                   for s in loc('.guide-evidence').all_inner_texts())
    hit('#btn-close-modal')

    # A real evidence citation, not mere navigation, marks the mapped story event.
    hit('#start-case1-btn')
    if width == 390:
        hit('#btn-mob-ev')
    hit('[data-pres-ev="ev_schedule_notice"]')
    hit('#present-submit')
    hit('[data-field="1"]')
    hit('#quote-field')
    p.reload()
    open_guide()
    assert ('1 ruled record' if en else '1 条已裁定记录') in row('hasty_generalization')
    assert ('not attempted' if en else '尚未作答') in row('hasty_generalization')
    assert json.loads(state())['stats'] == old['stats']

    # Guided does not imply unprompted: the target and definition were shown.
    hit('[data-practice="strawman"]')
    hit('[data-act="begin"]')
    # Historical right > 0 skips the question-family introduction.
    wrong = '[data-act="slippery_slope"]'
    if not loc(wrong).count():
        wrong = '[data-act="appeal_tradition"]'
    if not loc(wrong).count():
        wrong = '[data-act="appeal_emotion"]'
    # A new wrong submission must schedule a review but must not credit a new win.
    hit(wrong)
    record = json.loads(state())['stats']['strawman']
    assert record['right'] == 1 and record['total'] == 3 and record['support']['prompted'] == {'right':0,'total':1}
    assert 'due' in record
    p.reload()
    open_guide()
    assert ('With an in-game cue' if en else '有题内提示') in row('strawman')
    hit('#btn-close-modal')

    # A fresh optional warm-up rates one answer before any diagnostic is shown.
    hit('#open-hub-btn')
    hit('#extras > summary')
    arena = json.loads(loc('#arena-json').text_content())[0]
    hit('[data-play-arena="'+arena['id']+'"]')
    hit('[data-afal="'+arena['fallacy']+'"]')
    assert json.loads(state())['stats'][arena['fallacy']]['support']['unprompted'] == {'right':1,'total':1}

    # Same floor question: the first wrong answer triggers a visible prompt;
    # correcting it counts as prompted, not independently correct.
    p.reload()
    hit('#open-hub-btn')
    hit('#school-debates > summary')
    hit('[data-motion="2"]')
    motion = json.loads(loc('#club-data').text_content())['motions'][1]
    for combo in [motion['combinations'][0],motion['combinations'][2]]:
        hit('[data-card="'+combo['evidence']+'"]')
        hit('[data-card="'+combo['reasoning']+'"]')
        hit('#club-submit')
    before = json.loads(state())['stats']['strawman']
    hit('[data-floor="sound"]')
    assert loc('#floor-round [role=alert]').is_visible()
    hit('[data-floor="strawman"]')
    saved = state()
    after = json.loads(saved)['stats']['strawman']
    assert after['total'] == before['total'] + 2 and after['right'] == before['right'] + 1
    pre = before['support'].get('unprompted', {'right':0,'total':0})
    assert after['support']['unprompted'] == {'right':pre['right'],'total':pre['total']+1}
    assert after['support']['prompted'] == {'right':1,'total':2}
    p.reload()
    hit('#cover-lang-btn')
    open_guide()
    assert ('无题内提示' if en else 'Without an in-game cue') in row(arena['fallacy'])
    assert state() == saved
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors, errors
    p.close()
    print(width, 'EN' if en else 'ZH', 'offline' if offline else 'web', 'GUIDE-1–3 passed', flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
    for size in (390,1280):
        for english in (False,True):
            exercise(b,size,english)
    b.close()
