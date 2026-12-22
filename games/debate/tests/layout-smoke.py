"""Check rendered offline screens. Optionally set CHROME_BIN and SCREENSHOT_DIR."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'standalone/Debate-Arena-v2.8.html').as_uri()


def check(page, width, lang):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.context.set_offline(True)
    page.set_default_timeout(5000)
    page.goto(url)
    loc = page.locator

    def inspect(name, selector):
        page.evaluate('document.fonts.ready')
        if os.getenv('SCREENSHOT_DIR'):
            page.screenshot(path=f"{os.environ['SCREENSHOT_DIR']}/{width}-{lang}-{name}.png")
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
        boxes = page.locator(selector).evaluate_all("""els => els.map(el => {
            const r = el.getBoundingClientRect();
            return [r.left, r.right, r.top, r.bottom, el.scrollWidth - el.clientWidth];
        })""")
        assert boxes, selector
        for i, (left, right, top, bottom, overflow) in enumerate(boxes):
            assert -1 <= left < right <= width+1 and overflow <= 1, (name, boxes[i])
            for x, y, u, v, _ in boxes[:i]:
                assert right <= x or y <= left or bottom <= u or v <= top, (name, boxes)

    if lang == 'en':
        loc('#cover-lang-btn').click()
    loc('#open-hub-btn').click()
    assert loc('.story-counts b').all_text_contents() == ['0/3', '0/4', '0/2']
    assert loc('.suggested').bounding_box()['y'] < 844
    inspect('hub', '.story-counts span, [data-story]')
    loc('#btn-codex').click()
    inspect('guide', '[data-flaw]')
    loc('#btn-close-modal').click()
    loc('#school-debates summary').click()
    loc('[data-motion="1"]').click()
    loc('[data-kind="r"]').last.scroll_into_view_if_needed()
    inspect('cards', '.club-card')
    page.reload()
    loc('#start-case1-btn').click()
    assert loc('.clerk-guide').is_visible()
    loc('#btn-hold').click()
    page.reload()
    loc('#start-case1-btn').click()
    assert not loc('.clerk-guide').count()
    loc('#btn-settings').click()
    loc('#restore-guide').click()
    loc('#btn-close-modal').click()
    assert loc('.clerk-guide').is_visible()
    stage = json.loads(loc('#builtin-cases-json').text_content())[0]['stages'][0]
    target = next(i for i, s in enumerate(stage['statements']) if s['id'] == stage['targetStatementId'])
    loc(f'[data-sidx="{target}"]').click()
    if width < 768:
        loc('#btn-mob-ev').click()
    loc(f'[data-pres-ev="{stage["requiredEvidenceId"]}"]').click()
    if page.locator('#present-submit').count(): loc('#present-submit').click()
    if page.locator('dialog.paper').count():
        scope = page.locator('[data-field="1"]').inner_text().startswith(('Scope', '适用范围'))
        page.locator(f'[data-field="{int(scope)}"]').click()
        page.locator('#quote-field').click()
    assert loc('#topbar-brand[data-call]').is_visible()
    assert stage['recordDiff']['revised'][lang] in loc('#dialogue-text').inner_text()
    inspect('ruling', '#topbar-brand, #dialogue-text, .ruling-note')
    assert not errors, errors
    print(width, lang, 'PASS', flush=True)


with sync_playwright() as pw:
    path = os.getenv('CHROME_BIN')
    browser = pw.chromium.launch(**({'executable_path': path} if path else {'channel': 'chrome'}))
    for w in (390, 1280):
        for language in ('en', 'zh'):
            tab = browser.new_page(viewport={'width': w, 'height': 844})
            check(tab, w, language)
            tab.close()
    browser.close()
