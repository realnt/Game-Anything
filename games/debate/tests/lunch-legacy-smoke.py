"""A7: preserve old evidence as history; a naked old win never acquires current testimony."""
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright

URL=os.environ.get('DEBATE_URL',Path('dist-offline/OPEN_ME.html').resolve().as_uri())
CASE='case_half_hour_morning'
KEY=CASE+'/stage_3_signup'
VKEY=KEY+'/lunch-v1'
def pair(zh,en): return dict(zh=zh,en=en)
OLD=[pair('晚半小时的早晨','Half an Hour Later'),pair('报名表','Sign-up sheet'),
     pair('所有场次均报名','All sessions had a sign-up sheet'),
     pair('报名表仅含两场自愿活动','The sign-up sheet covers only two optional sessions.'),
     pair('只核实两场','Only two sessions checked.')]

def run(browser, width, en, snapshot):
    g=browser.new_page(viewport=dict(width=width,height=844),has_touch=width==390)
    g.context.set_offline(URL.startswith('file:')); errors=[];g.on('pageerror',lambda e:errors.append(str(e)))
    g.goto(URL); loc=g.locator; g.set_default_timeout(6500)
    if en:loc('#cover-lang-btn').click()
    book=dict(v=1,wins=[KEY],built=['unrelated-tag'],stamps=['old-stamp'])
    journal=dict(v=1,cases={KEY:OLD} if snapshot else {},first={},stats={},flags={'other':'kept'},history={})
    g.evaluate('([b,j])=>{localStorage.debate29_book=JSON.stringify(b);localStorage.debate293_journal=JSON.stringify(j);localStorage.debate28_path_1="1";localStorage.debate28_path_2="1"}',[book,journal])
    for i in range(2):
        g.reload()
        store=g.evaluate('JSON.parse(localStorage.debate293_journal)')
        assert store['cases'].keys()=={KEY} and store['first']=={} and store['history']=={}
        assert store['flags']==journal['flags'] and store['stats']=={}
        assert g.evaluate('JSON.parse(localStorage.debate29_book)')==book
        assert g.evaluate('[localStorage.debate28_path_1,localStorage.debate28_path_2]')==['1','1']
        saved=store['cases'][KEY]
        if snapshot: assert saved==OLD
        else: assert saved[0]['en']=='Earlier Case 01 · Historical record'
        loc('#cover-codex-btn').click()
        archive=loc('.ledger').filter(has=loc('.archive')).first
        assert '1 / 24' in archive.locator('summary').first.inner_text()
        drawn=archive.locator('.archive').first.text_content()
        assert ('The sign-up sheet covers' if en else '报名表仅含') in drawn if snapshot else ('old save' if en else '旧档') in drawn
        assert 'original survey' not in drawn and '问卷' not in drawn
        g.reload();loc('#cover-lang-btn').click();en=not en
    # Actually earn the new survey ruling on the same save, without erasing the previous entry.
    loc('#start-case1-btn').click()
    if loc('#btn-dismiss-clerk').count():loc('#btn-dismiss-clerk').click()
    def submit(id,field=None):
        if width==390:loc('#btn-mob-ev').click()
        loc('[data-pres-ev="ev_'+id+'"]').click()
        if field is None:loc('#present-submit').click()
        else:loc('[data-field="'+str(field)+'"]').click();loc('#quote-field').click()
    submit('schedule_notice',1);assert loc('#stage-pill').inner_text()=='2 / 4';loc('[data-sidx="2"]').click();loc('#btn-hold').click()
    submit('tutoring_schedule',0)
    for k in ['c','e','r']:loc('[data-cid="s2_'+k+'_ok"]').click()
    loc('#btn-submit-forge').click();assert loc('#stage-pill').inner_text()=='3 / 4'
    assert VKEY not in g.evaluate('JSON.parse(localStorage.debate293_journal).cases')
    loc('[data-sidx="1"]').click();submit('lunch_arrival_survey');g.reload()
    current=g.evaluate('JSON.parse(localStorage.debate293_journal).cases')
    assert current[KEY]==saved, current[KEY]
    assert current[VKEY][3]==next(e['text'] for e in json.loads((Path(__file__).parent/'fixtures/missing-lunch-case.json').read_text())['records'] if e['id']=='ev_lunch_arrival_survey')
    assert CASE+'/stage_4_every/lunch-v1' not in current
    assert g.evaluate('JSON.parse(localStorage.debate29_book).wins').count(KEY)==1
    assert not errors, errors
    print(width,'old-snapshot' if snapshot else 'book-only','both languages','and actual new ruling: PASS',flush=True);g.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'))
    for w in [390,1280]:
        for old in [False,True]:run(b,w,w==1280,old)
    b.close()
