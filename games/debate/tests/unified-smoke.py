"""Run with Python 3, playwright and installed Chrome. No web server required."""
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for (w, en) in [(390, True), (390, False), (1280, True), (1280, False)]:
        g = b.new_page(viewport=dict(width=w, height=844))
        g.set_default_timeout(7000)
        errors = []
        g.on('pageerror', lambda e: errors.append(e))
        g.context.set_offline(True)
        g.goto((Path(__file__).parent.parent / 'standalone/Debate-Arena-v2.8.html').resolve().as_uri())

        def hit(q):
            g.locator(q).click()

        def ev(x):
            if w < 768:
                hit('#btn-mob-ev')
            hit('[data-pres-ev=ev_' + x + ']')

        def stage():
            hit('#btn-next-stage')

        def card(x):
            hit('[data-cid=' + x + ']')
        if en:
            hit('#cover-lang-btn')
        hit('#start-case1-btn')
        hit('#btn-dismiss-clerk')
        ev('schedule_notice')
        stage()
        hit('[data-sidx="2"]')
        ev('score_table')
        hit('#btn-hold')
        ev('tutoring_schedule')
        for x in ['c_ok', 'e_ok', 'r_bad']:
            card('s2_' + x)
        hit('#btn-submit-forge')
        hit('#btn-lang')
        hit('#btn-lang')
        card('s2_r_bad')
        card('s2_r_ok')
        hit('#btn-submit-forge')
        stage()
        hit('[data-sidx="1"]')
        ev('signup_sheet')
        stage()
        hit('[data-sidx="1"]')
        hit('#btn-hold')
        ev('week1_notice')
        for x in ['r_ok', 'e_ok', 'c_ok']:
            card('s4_' + x)
        hit('#btn-submit-forge')
        stage()
        seen = []
        for j in range(3):
            q = g.locator('.rv-pair').inner_text()
            a = 2 if '缺页' in q or 'missing' in q else 1 if '统一' in q or 'Required' in q else 0
            seen.append(a)
            if j == 0:
                hit('[data-verdict="' + str((a + 1) % 3) + '"]')
                hit('[data-reason="' + str(a) + '"]')
                assert g.locator('.rv-error').count()
            hit('[data-verdict="' + str(a) + '"]')
            hit('#btn-lang')
            assert g.locator('[aria-pressed=true][data-verdict]').count() == 1
            hit('#btn-lang')
            assert g.evaluate('document.body.scrollWidth<=innerWidth')
            hit('[data-reason="' + str(a) + '"]')
            if j != 2:
                hit('#swap-file')
        assert g.locator('.review-result p').count() == 3
        print(w, 'English' if en else 'Chinese', seen, errors)
        assert len(set(seen)) == 3 and (not errors)
        g.close()
