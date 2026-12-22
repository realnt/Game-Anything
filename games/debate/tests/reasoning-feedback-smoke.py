"""#94 F1: try six errors through the real buttons. Set DEBATE_URL to a built web or offline URL."""
from os import environ
from pathlib import Path
from playwright.sync_api import sync_playwright

url = environ.get('DEBATE_URL', Path('dist-offline/OPEN_ME.html').resolve().as_uri())


def exercise(browser, width, en):
    page = browser.new_page(viewport=dict(width=width, height=844), has_touch=width==390)
    page.context.set_offline(url.startswith('file:'))
    page.set_default_timeout(7000)
    errors = []
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.goto(url)
    loc = page.locator

    def hit(q):
        button = loc(q)
        if width==390:
            button.tap()
        else:
            button.focus()
            button.press('Enter')

    def ev(key, field=None):
        if width==390:
            hit('#btn-mob-ev')
        hit('[data-pres-ev="ev_'+key+'"]')
        if loc('#present-submit').count():
            hit('#present-submit')
        else:
            hit('[data-field="'+str(0 if field is None else field)+'"]')
            hit('#quote-field')

    def expect(zh, english, cost, speaker='witness'):
        box = loc('#stage-col .decision-feedback')
        shown = box.inner_text()
        assert (english if en else zh) in shown, shown
        names={'witness':('证人回应：','Witness:'),'chair':('主持人：','Chair:'),'system':('法庭提示：','Court feedback:')}
        assert box.locator('strong').last.inner_text().strip()==names[speaker][en], shown
        assert ('?' if en else '？') in shown
        assert box.locator('.shield-result.'+cost).count()==1
        assert loc('#decision-announcement').text_content()==shown.strip()
        if loc('#resume-stage').count():
            hit('#resume-stage')

    def forge(prefix, *ids):
        hit('#btn-clear-forge')
        for id in ids:
            hit(f'[data-cid="{prefix}_{id}"]')
        hit('#btn-submit-forge')

    if en:
        hit('#cover-lang-btn')
    hit('#start-case1-btn')
    hit('#btn-dismiss-clerk')
    # Reading Lin's note is free; actively asking uses only the one check,
    # not a shield, and reveals no new evidence or testimony choice.
    def choices():
        return [loc('[data-sidx]').evaluate_all('(els)=>els.map(e=>e.dataset.sidx)'),
                loc('[data-pres-ev]').evaluate_all('(els)=>els.map(e=>e.dataset.presEv).sort()')]
    before = choices()
    hit('.partner-art')
    assert '1/1' in loc('.partner-art').inner_text()
    hit('#ask-lin')
    assert '0/1' in loc('.partner-art').inner_text()
    assert loc('#shield-count').get_attribute('aria-label')=='3/3' and choices()==before
    # Wrong target: challenging an agreed report is different from challenging its inference.
    hit('[data-sidx="1"]')
    ev('score_table')
    expect('比较了两次平均分','compares two averages','spent')
    hit('[data-sidx="0"]')
    ev('schedule_notice',1)
    assert loc('#stage-pill').inner_text() == '2 / 4'
    hit('[data-sidx="2"]')
    # Insufficient: the observations stand; an alternative explanation remains open.
    ev('score_table')
    expect('除了到校时间','Besides arrival time','free','system')
    assert not loc('[data-pres-ev="ev_tutoring_schedule"]').count()
    hit('#btn-hold')
    ev('tutoring_schedule',0)
    assert loc('.blind-card').count()==6 and not loc('.blind-card.selected').count()
    # Causal leap: same baseline does not isolate the effect.
    forge('s2','c_ok','e_ok','r_bad')
    expect('起点相同','starting scores','spent','chair')
    hit('#btn-lang')
    assert loc('.decision-feedback strong').last.inner_text().strip()==('主持人：' if en else 'Chair:')
    assert loc('#decision-announcement[role=status]').count()==1
    hit('#btn-lang')
    # Another plausible but unsupported trio; repeated submission does not cost again.
    hit('#btn-submit-forge')
    expect('起点相同','starting scores','repeat','chair')
    forge('s2','c_ok','e_ok','r_ok')
    assert loc('#stage-pill').inner_text() == '3 / 4'
    hit('[data-sidx="1"]')
    # Irrelevant: a timetable describes sessions, not the trade-off omitted by the survey.
    ev('tutoring_schedule')
    expect('实际回答','actually answered','spent')
    ev('lunch_arrival_survey')
    assert loc('#stage-pill').inner_text() == '4 / 4'
    hit('[data-sidx="1"]')
    hit('#btn-hold')
    ev('lunch_student_account')
    # Overgeneralisation: one report cannot establish universal harm.
    forge('s4','r_ok','e_ok','c_over')
    expect('其他人','others felt','spent')
    # A self-report cannot isolate the cause of attention changes.
    forge('s4','c_ok','e_ok','r_under')
    expect('隔离其他变化','isolate other changes','spent','chair')
    forge('s4','r_ok','c_ok','e_ok')
    assert loc('#policy-heading').is_visible() and not loc('#to-four').count()
    # A Case 02 speaker is attached to the message, not inferred from phase.
    page.reload()
    hit('#open-hub-btn')
    hit('[data-story="1"]')
    for quote,speaker in [(0,'chen'),(3,'system'),(2,'system')]:
        hit(f'[data-q="{quote}"]')
        hit('[data-rule="0"]')
        box=loc('.decision-feedback')
        expected={'chen':('陈睿：','Chen Rui:'),'system':('法庭提示：','Court feedback:')}[speaker][en]
        assert box.locator('strong').last.inner_text().strip()==expected
        assert loc('#decision-announcement').text_content()==box.inner_text().strip()
        assert not box.locator('[role=status],[role=alert]').count()
    assert not errors, errors
    print(width, 'en' if en else 'zh', 'six diagnoses, wrong/repeated and corrected CER passed', flush=True)
    page.close()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=environ.get('CHROME_BIN'))
    for width in [390,1280]:
        for en in [False,True]:
            exercise(browser,width,en)
    browser.close()
