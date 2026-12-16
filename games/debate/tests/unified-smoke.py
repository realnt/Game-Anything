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
            hit('#present-submit')
            if g.locator('dialog.paper').count():
                if g.locator('#joint-title').count():
                    g.locator('[data-field="0"]').click()
                    g.locator('[data-field="1"]').click()
                else:
                    scope = g.locator('[data-field="1"]').inner_text().startswith(('Scope', '适用范围'))
                    g.locator(f'[data-field="{int(scope)}"]').click()
                g.locator('#quote-field').click()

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
        assert g.locator('#flip-now').count()
        for attempt in range(2):
            poll = g.locator('#after-school').inner_text()
            all_voted = '96' in poll
            if attempt:
                assert all_voted != previous
            previous = all_voted
            accept, reject = '[data-news=yes]', '[data-news=no]'
            hit(reject if all_voted else accept)
            assert g.locator('#after-school [role=status]').inner_text()
            assert not g.locator('[data-news=swap]').count()
            hit(accept if all_voted else reject)
            assert g.locator('[data-news=swap]').is_visible()
            assert g.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if not attempt:
                hit('[data-news=swap]')
        assert g.evaluate("JSON.parse(localStorage.debate29_book).stamps.includes('case_half_hour_morning/fair')")
        assert not g.evaluate("JSON.parse(localStorage.debate29_book).stamps.includes('case_half_hour_morning/clean')")
        assert len(set(seen)) == 3 and (not errors)
        # Stay in the same tab and follow the actual story buttons.
        hit('#to-four')
        hit('[data-q="2"]')
        hit('#ask')
        hit('[data-file="key"]')
        hit('[data-file="register"]')
        hit('[data-rule="1"]')
        for kind in ['claims', 'facts', 'reasons']:
            hit(f'[data-compose="{kind}1"]')
        hit('#argue')
        hit('[data-plan="1"]')
        hit('#next-city')
        assert g.locator('[data-ally]').count()==2
        ally = 'chen' if en else 'lin'
        hit(f'[data-ally="{ally}"]')
        note = g.locator('.team-check [role=status]')
        assert '0/1' in note.inner_text()
        assert note.locator(f'[data-cast="{ally}"]').count()
        original = note.inner_text()
        hit('#btn-lang')
        assert note.inner_text()!=original and not g.locator('[data-ally]').count()
        hit('#btn-lang')
        assert g.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not g.locator('#btn-dismiss-clerk').count()
        for i, record in enumerate(['sensors','subway','retail','emergency'], 1):
            assert not g.locator('[data-ally]').count()
            assert note.inner_text()==original
            target=[0,2,1,1][i-1]
            hit(f'[data-sidx="{target}"]')
            if i in (2,4):
                hit('#btn-hold')
            ev(record)
            if i in (2,4):
                for role in ['c','e','r']:
                    card(f'ps{i}_{role}_ok')
                hit('#btn-submit-forge')
            stage()
        hit('[data-inquiry="1"]')
        hit('[data-minute="0"]')
        assert g.locator('#city-outcome').is_visible()
        hit('#btn-to-hub-end')
        for reload in [False, True]:
            if reload:
                g.reload()
                hit('#open-hub-btn')
            summary=g.locator('#story-progress').inner_text()
            assert all(k in summary for k in ['3/3','1/4','1/2']), summary
            assert g.locator('[data-story] small').all_inner_texts()==['✓']*3
            assert g.evaluate('document.body.scrollWidth<=innerWidth')
        assert not errors, errors
        print(w, en, 'full campaign and reload PASS', flush=True)
        g.close()
