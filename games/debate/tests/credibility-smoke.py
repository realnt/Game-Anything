"""Check credibility accounting, draft retention and live testimony on the offline build."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'standalone/Debate-Arena-v2.8.html').as_uri()
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width in [390, 1280]:
        for language in ['zh', 'en']:
            page = browser.new_page(viewport=dict(width=width, height=844))
            page.context.set_offline(True)
            page.set_default_timeout(4500)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.goto(url)
            def hit(selector):
                page.locator(selector).click()
            def present(evidence):
                if width < 768:
                    hit('#btn-mob-ev')
                hit(f'[data-pres-ev="{evidence}"]')
                hit('#present-submit')
                if page.locator('dialog.paper').count():
                    scope = page.locator('[data-field="1"]').inner_text().startswith(('Scope', '适用范围'))
                    page.locator(f'[data-field="{int(scope)}"]').click()
                    page.locator('#quote-field').click()
            def shields(count):
                assert page.locator('#shield-count').get_attribute('aria-label') == f'{count}/3'
            def pick(card):
                hit(f'[data-cid="s2_{card}"]')
            if language == 'en':
                hit('#cover-lang-btn')
            hit('#start-case1-btn')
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
            present('ev_score_table')
            shields(2)
            present('ev_schedule_notice')
            hit('#btn-next-stage')
            hit('[data-sidx="2"]')
            # #53 The same table probes causation here. Stage 1 above is still penalised.
            present('ev_score_table')
            shields(2)
            hint = page.locator('#stage-col .feedback-panel.press')
            assert ('after-school plans' if language == 'en' else '放学后的安排') in hint.inner_text()
            assert not page.locator('.debit, [data-pres-ev="ev_tutoring_schedule"]').count()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            hit('#btn-lang')
            assert ('after-school plans' if other == 'en' else '放学后的安排') in hint.inner_text()
            hit('#btn-lang')
            present('ev_score_table')
            shields(2)
            hit('#btn-hold')
            present('ev_score_table')
            assert ('schedules you found' if language == 'en' else '刚找到的课后辅导安排') in hint.inner_text()
            shields(2)
            present('ev_tutoring_schedule')
            for card in ['e_ok', 'c_ok', 'r_ok']:
                pick(card)
            hit('#btn-submit-forge')
            shields(2)
            for card in ['c_ok','e_ok','c_over','e_ok']:
                pick(card)
            hit('#btn-submit-forge')
            shields(1)
            hit('#btn-submit-forge')
            shields(1)
            hit('#btn-lang')
            hit('#btn-lang')
            shields(1)
            pick('r_ok')
            pick('r_bad')
            hit('#btn-submit-forge')
            shields(0)
            assert page.locator('#recess').is_visible()
            assert not page.locator('#btn-submit-forge').count()
            assert page.evaluate('document.body.scrollWidth<=innerWidth')
            hit('#resume-stage')
            shields(3)
            assert '1' in page.locator('#tab-records').text_content()
            for card in ['c_over','c_ok','r_bad','r_ok']:
                pick(card)
            hit('#btn-submit-forge')
            hit('#btn-next-stage')
            shields(3)
            assert not errors, errors
            print(width, language, 'PASS', flush=True)
            page.close()
    browser.close()
