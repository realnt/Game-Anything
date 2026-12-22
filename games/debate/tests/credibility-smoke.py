"""Check credibility accounting, draft retention and live testimony on the offline build."""
from pathlib import Path
from os import environ
import json
from playwright.sync_api import sync_playwright

url = environ.get('DEBATE_URL', (Path(__file__).resolve().parents[1] / 'standalone/Debate-Arena-v2.8.html').as_uri())
with sync_playwright() as p:
    chromium = environ.get('CHROME_BIN')
    browser = p.chromium.launch(executable_path=chromium) if chromium else p.chromium.launch(channel='chrome')
    for width in [390, 1280]:
        for language in ['zh', 'en']:
            reduced = (width == 390) == (language == 'en')
            page = browser.new_page(viewport=dict(width=width, height=844), reduced_motion='reduce' if reduced else 'no-preference')
            page.context.set_offline(url.startswith('file:'))
            page.set_default_timeout(4500)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.goto(url)
            def hit(selector):
                page.locator(selector).click()
            def present(evidence, bad_citation=False):
                if width < 768:
                    hit('#btn-mob-ev')
                hit(f'[data-pres-ev="{evidence}"]')
                if page.locator('#present-submit').count(): hit('#present-submit')
                if page.locator('dialog.paper').count():
                    scope = evidence == 'ev_schedule_notice'
                    if bad_citation:
                        before = page.locator('#shield-count').get_attribute('aria-label')
                        page.locator(f'[data-field="{1-int(scope)}"]').click()
                        hit('#quote-field')
                        note = page.locator('dialog.paper [role=status]').inner_text()
                        assert ('No credibility shield lost' if language == 'en' else '不扣信誉盾') in note
                        assert before in note
                        assert page.locator('#shield-count').get_attribute('aria-label') == before
                    page.locator(f'[data-field="{int(scope)}"]').click()
                    page.locator('#quote-field').click()
            def shields(count):
                assert page.locator('#shield-count').get_attribute('aria-label') == f'{count}/3'
            labels = {
                'spent': ('扣除 1 枚信誉盾', 'Lost 1 credibility shield'),
                'repeat': ('相同的提交不再扣信誉盾', 'Same submission. No credibility shield lost'),
                'free': ('不扣信誉盾', 'No credibility shield lost'),
                'arrange': ('不扣信誉盾', 'No credibility shield lost'),
            }
            def feedback(cost, remaining):
                panel = page.locator('#stage-col .decision-feedback')
                assert panel.count() == 1
                result = panel.locator(f'.shield-result.{cost}').inner_text()
                assert labels[cost][language == 'en'] in result and f'{remaining}/3' in result
                announcement = page.locator('#decision-announcement[role=status]')
                assert announcement.text_content() == panel.inner_text().strip()
                assert not panel.locator('[role=alert], [role=status]').count()
                page.wait_for_function('''() => {
                    const box = document.querySelector('#stage-col .decision-feedback').getBoundingClientRect();
                    return box.top >= document.querySelector('header.topbar').getBoundingClientRect().bottom && box.bottom <= innerHeight;
                }''')
            def pick(card):
                hit(f'[data-cid="s2_{card}"]')
            if language == 'en':
                hit('#cover-lang-btn')
            hit('#start-case1-btn')
            rule = page.locator('.clerk-guide').inner_text()
            assert ('citation attempts' if language == 'en' else '试选引文') in rule
            hit('#btn-dismiss-clerk')
            hit('#btn-lang')
            other = 'zh' if language == 'en' else 'en'
            stages = json.loads(page.locator('#builtin-cases-json').text_content())[0]['stages']
            assert stages[0]['statements'][0]['text'][other] in page.locator('#dialogue-text').inner_text()
            hit('#btn-lang')
            hit('#btn-hold')
            shields(3)
            present('ev_score_table')
            shields(2)
            feedback('spent', 2)
            present('ev_score_table')
            shields(2)
            feedback('repeat', 2)
            hit('#btn-lang')
            assert labels['repeat'][language != 'en'] in page.locator('.decision-feedback').inner_text()
            assert page.evaluate("document.activeElement.id === 'btn-lang'")
            assert page.locator('#decision-announcement').text_content() == ''
            hit('#btn-lang')
            present('ev_schedule_notice', bad_citation=True)
            assert page.locator('.last-ruling[data-completed-index="0"] .ruling-revision').is_visible()
            assert not page.locator('#stage-col .decision-feedback').count()
            assert page.locator('#decision-announcement').text_content() == ''
            assert page.locator('#stage-pill').inner_text() == '2 / 4'
            hit('[data-sidx="2"]')
            # #53 The same table probes causation here. Stage 1 above is still penalised.
            present('ev_score_table')
            shields(2)
            hint = page.locator('#stage-col .feedback-panel.press')
            assert ('Besides arrival time' if language == 'en' else '除了到校时间') in hint.inner_text()
            feedback('free', 2)
            assert not page.locator('[data-pres-ev="ev_tutoring_schedule"]').count()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            hit('#btn-lang')
            assert ('Besides arrival time' if other == 'en' else '除了到校时间') in hint.inner_text()
            hit('#btn-lang')
            present('ev_score_table')
            shields(2)
            hit('#btn-hold')
            present('ev_score_table')
            assert ('another record' if language == 'en' else '另一份记录') in hint.inner_text()
            shields(2)
            present('ev_tutoring_schedule')
            for card in ['e_ok', 'c_ok', 'r_ok']:
                pick(card)
            hit('#btn-submit-forge')
            shields(2)
            feedback('arrange', 2)
            label = page.locator('#stage-col .decision-feedback strong').last
            assert label.inner_text().strip() == ('Court feedback:' if language=='en' else '法庭提示：')
            for card in ['c_ok','e_ok','c_over','e_ok']:
                pick(card)
            hit('#btn-submit-forge')
            shields(1)
            feedback('spent', 1)
            hit('#btn-submit-forge')
            shields(1)
            feedback('repeat', 1)
            hit('#btn-lang')
            hit('#btn-lang')
            shields(1)
            pick('r_ok')
            pick('r_bad')
            hit('#btn-submit-forge')
            shields(0)
            feedback('spent', 0)
            assert page.locator('#recess').is_visible()
            assert label.inner_text().strip() == ('Chair:' if language=='en' else '主持人：')
            assert not page.locator('#btn-submit-forge').count()
            assert page.evaluate('document.body.scrollWidth<=innerWidth')
            hit('#resume-stage')
            shields(3)
            assert page.locator('#decision-announcement').text_content() == ''
            assert '1' in page.locator('#tab-records').text_content()
            for card in ['c_over','c_ok','r_bad','r_ok']:
                pick(card)
            hit('#btn-submit-forge')
            assert page.locator('#decision-announcement').text_content() == ''
            assert page.locator('#stage-pill').inner_text() == '3 / 4'
            shields(3)
            hit('#btn-back-hub')
            assert page.locator('#decision-announcement').text_content() == ''
            assert not errors, errors
            print(width, language, 'PASS', flush=True)
            page.close()
    browser.close()
