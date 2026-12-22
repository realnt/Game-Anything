"""Run with Python Playwright; set DEBATE_URL to test a built page instead of source."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from os import environ

source_url = (Path(__file__).parent.parent / 'standalone/Debate-Arena-v2.8.html').resolve().as_uri()
url = environ.get('DEBATE_URL', source_url)
offline = url.startswith('file:')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=environ.get('CHROME_BIN')) if environ.get('CHROME_BIN') else p.chromium.launch(channel='chrome')
    sizes=[320] if environ.get('DEBATE_NARROW')=='1' else [390,1280]
    for w,en in ((w,en) for w in sizes for en in [True,False]):
        g = b.new_page(viewport=dict(width=w, height=568 if w==320 else 844 if w==390 else 720), has_touch=w < 768)
        g.set_default_timeout(7000)
        errors = []
        g.on('pageerror', lambda e: errors.append(e))
        requests = []
        g.on('request', lambda req: requests.append(req.url))
        g.context.set_offline(offline)
        g.goto(url)

        def hit(q):
            g.locator(q).click()

        def ev(x):
            if w < 768:
                hit('#btn-mob-ev')
            hit('[data-pres-ev=ev_' + x + ']')
            if g.locator('#present-submit').count(): hit('#present-submit')
            if g.locator('dialog.paper').count():
                if g.locator('#joint-title').count():
                    g.locator('[data-field="0"]').click()
                    g.locator('[data-field="1"]').click()
                else:
                    scope = x == 'schedule_notice'
                    g.locator(f'[data-field="{int(scope)}"]').click()
                g.locator('#quote-field').click()

        completed=iter([0,1,2,3]*2)
        def stage():
            stage_no=next(completed)
            assert not g.locator('#btn-next-stage').count()
            assert g.locator(f'.last-ruling[data-completed-index="{stage_no}"] .ruling-revision').is_visible()
            if stage_no<3: assert g.locator('#stage-pill').inner_text()==f'{stage_no+2} / 4'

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
        ev('lunch_arrival_survey')
        stage()
        hit('[data-sidx="1"]')
        hit('#btn-hold')
        ev('lunch_student_account')
        for x in ['r_ok', 'e_ok', 'c_ok']:
            card('s4_' + x)
        hit('#btn-submit-forge')
        stage()
        assert g.locator('#policy-heading').evaluate('e=>e===document.activeElement')
        def pick(group, value):
            item = g.locator(f'[data-policy-{group}="{value}"]')
            if w < 768: item.tap()
            else: item.press('Enter')
        paths = [
            ('conditional', ['schedule_notice','lunch_student_account'], 'conditional-basis'),
            ('oppose_now', ['lunch_arrival_survey','lunch_student_account'], 'oppose_now-basis'),
            ('controlled_pilot', ['score_table','schedule_notice','tutoring_schedule'], 'controlled_pilot-basis'),
            ('controlled_pilot', ['score_table','tutoring_schedule'], 'compare-like-groups'),
            ('oppose_now', ['tutoring_schedule','score_table','schedule_notice'], 'compare-like-groups'),
            ('oppose_now', ['schedule_notice','lunch_arrival_survey'], 'ask-before-extending'),
        ]
        for n,(stance,records,reason_id) in enumerate(paths):
            assert g.locator('#policy-next').is_disabled()
            pick('stance',stance); hit('#policy-next')
            if n==0:
                def reread(keyboard_close=False):
                    chosen=lambda: g.locator('[data-policy-record][aria-pressed=true],[data-policy-reason][aria-pressed=true]').evaluate_all('els=>els.map(e=>e.getAttribute("data-policy-record")||e.getAttribute("data-policy-reason"))')
                    saved=chosen();op=g.locator('#policy-file')
                    if w<768: op.tap()
                    else: op.press('Enter')
                    file=g.locator('#side-col')
                    assert file.is_visible() and '07:30' in file.inner_text() and '16:30' in file.inner_text()
                    assert ('Only question' if en else '唯一问题') in file.inner_text() and '72 → 80' in file.inner_text()
                    if w<768:
                        assert op.get_attribute('aria-expanded')=='true'
                        if keyboard_close: g.keyboard.press('Escape')
                        else: g.locator('#btn-close-drawer').tap()
                        assert op.evaluate('e=>e===document.activeElement') and not file.is_visible()
                    assert chosen()==saved
                reread()
                # Reported playtest: good score and tutoring records, wrong evidence for a lunch safeguard.
                for x in ('score_table','tutoring_schedule'):pick('record','ev_'+x)
                hit('#policy-next');pick('reason',reason_id);hit('#policy-submit')
                gap=g.locator('.decision-feedback').inner_text()
                assert all(x in gap for x in (['scores','tutoring','rest'] if en else ['成绩','辅导','休息']))
                assert not g.locator('.policy-result,#to-four').count()
                assert g.locator('#policy-back').inner_text()==('Revise my evidence' if en else '修改引用材料')
                assert g.locator('#policy-back').evaluate('''b=>{
                    const r=b.getBoundingClientRect(), f=document.querySelector('.decision-feedback').getBoundingClientRect();
                    const top=document.querySelector('header.topbar').getBoundingClientRect().bottom;
                    return document.activeElement===b && f.top>=top-1 && r.bottom<=innerHeight+1 &&
                      b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
                }'''), 'learner must see both the diagnosis and the actual repair target without scrolling'
                hit('#policy-back')
                assert sorted(g.locator('[data-policy-record][aria-pressed=true]').evaluate_all('els=>els.map(e=>e.dataset.policyRecord)'))==['ev_score_table','ev_tutoring_schedule']
                hit('#policy-next')
                assert g.locator('[data-policy-reason][aria-pressed=true]').get_attribute('data-policy-reason')==reason_id
                hit('#policy-submit');hit('#policy-rethink')
                assert g.locator('[data-policy-stance][aria-pressed=true]').get_attribute('data-policy-stance')==stance
                hit('#policy-next')
                for x in ('score_table','tutoring_schedule'):pick('record','ev_'+x)
            if n==2:
                pick('record','ev_lunch_arrival_survey');hit('#policy-next')
                pick('reason','ask-before-extending');hit('#policy-submit')
                assert not g.locator('.policy-result').count(), 'a survey is not a controlled comparison'
                assert g.locator('.decision-feedback').is_visible()
                hit('#policy-new-reason');hit('#policy-back');pick('record','ev_lunch_arrival_survey')
            if n<3:
                unrelated=['ev_score_table','ev_score_table','ev_lunch_arrival_survey'][n]
                pick('record',unrelated); hit('#policy-next');pick('reason',reason_id);hit('#policy-submit')
                assert g.locator('.decision-feedback').is_visible() and not g.locator('#to-four').count()
                hit('#policy-back');pick('record',unrelated)
            for x in records: pick('record','ev_'+x)
            if n==0: pick('record','ev_score_table')
            hit('#policy-next')
            pick('reason',stance+'-leap'); hit('#policy-submit')
            assert g.locator('.decision-feedback .shield-result.free').is_visible()
            assert not g.locator('#to-four').count()
            if n==0: assert g.evaluate("localStorage.getItem('debate28_path_1')!=='1'")
            if n==1:
                pick('reason','silent-rejection'); hit('#policy-submit')
                assert g.locator('.decision-feedback').is_visible()
            if n==2:
                pick('reason','no-effect'); hit('#policy-submit')
                assert g.locator('.decision-feedback').is_visible()
            if n==0:
                pick('reason',reason_id);reread(keyboard_close=True); hit('#policy-submit')
                assert g.locator('.decision-feedback').is_visible()
                hit('#policy-back');pick('record','ev_score_table');hit('#policy-next')
            pick('reason',reason_id);hit('#btn-lang');hit('#btn-lang')
            assert g.locator('[data-policy-reason][aria-pressed=true]').count()==1
            hit('#policy-submit')
            assert g.locator('.policy-result').is_visible()
            assert not g.locator('#to-four').count(), 'Class B independent review must precede the case unlock'
            assert g.evaluate("localStorage.getItem('debate28_path_1')!=='1' && !(JSON.parse(localStorage.debate293_journal||'{}').flags||{}).case_half_hour_morning")
            assert g.locator('details',has_text='My submitted argument' if en else '我提交的论证').count()>=1
            assert g.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if n+1<len(paths): hit('#policy-again')
        hit('#policy-practice')
        seen = []
        for j in range(3):
            q = g.locator('.rv-pair').inner_text()
            a = 2 if '缺页' in q or 'missing' in q else 1 if '统一' in q or 'Required' in q else 0
            seen.append(a)
            if j == 0:
                hit('[data-verdict="' + str((a + 1) % 3) + '"]')
                wrong_reason = g.locator(f'[data-reason="{a}"]')
                if w < 768:
                    wrong_reason.tap()
                else:
                    wrong_reason.press('Enter')
                assert g.locator('.rv-error').count()
                assert not g.locator('#to-four').count() and g.evaluate("localStorage.getItem('debate28_path_1')!=='1'")
            hit('[data-verdict="' + str(a) + '"]')
            hit('#btn-lang')
            assert g.locator('[aria-pressed=true][data-verdict]').count() == 1
            hit('#btn-lang')
            assert g.evaluate('document.body.scrollWidth<=innerWidth')
            reason = g.locator(f'[data-reason="{a}"]')
            if w < 768:
                reason.tap()
            else:
                reason.press('Enter')
            # Wait for the deferred document-level keyboard focus fallback.
            g.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
            # The concluded verdict comes before any optional exercise, including for keyboard users.
            result = g.locator('.policy-result')
            assert result.locator('p').first.inner_text().strip()
            assert g.locator('.ruling-card > :first-child').evaluate("e => e.matches('.review-result')")
            assert result.locator('[role=heading]').evaluate("e => e === document.activeElement")
            next_case = g.locator('#to-four')
            assert g.evaluate("localStorage.debate28_path_1==='1' && JSON.parse(localStorage.debate293_journal).flags.case_half_hour_morning===true")
            assert next_case.evaluate("e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }")
            g.keyboard.press('Tab')
            assert next_case.evaluate("e => e === document.activeElement")
            assert g.locator('#after-school').evaluate("e => e.previousElementSibling.matches('.review-result')")
            assert ('Optional' if en else '选做') in g.locator('#after-school').inner_text()
            if j != 2:
                hit('#swap-file')
        assert g.locator('.review-result:not(.policy-result) p').count() == 3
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
        mobile_topics=['Nightly totals','Unfinished work','Across the week','Morning seats'] if en else ['每晚总数','未完作业','五晚记录','早辅座位']
        assert g.locator('[data-q]').all_inner_texts()==[f'{i+1}. {title}' for i,title in enumerate(mobile_topics)]
        hit('[data-q="2"]')
        assert g.locator('[data-q="2"]').get_attribute('aria-pressed')=='true'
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
        def activate(item):
            if w < 768:
                item.tap()
            else:
                item.focus()
                g.keyboard.press('Enter')
                # Let the app's keyboard focus fallback finish before assertions.
                g.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")

        def vote(inquiry_words):
            region = g.locator('.city-vote')
            assert '90' not in region.inner_text() and '10 秒' not in region.inner_text()
            activate(region.locator('[data-inquiry]').filter(has_text=inquiry_words))
            assert g.locator('#city-minute-prompt').evaluate('e => document.activeElement === e')
            return region

        def minutes(words):
            return g.locator('[data-minute]').filter(has_text=words)

        def flags():
            return g.evaluate("['debate28_city_0','debate28_city_1'].map(k=>localStorage.getItem(k))")

        def wrong(words, feedback, expected_flags):
            shields = g.locator('#shield-count:visible')
            before = (shields.count(), g.evaluate("localStorage.getItem('debate29_book')"))
            activate(minutes(words))
            assert g.locator('.city-vote [role=alert]').inner_text() == feedback
            assert not g.locator('#city-outcome').count()
            assert flags() == expected_flags
            assert (shields.count(), g.evaluate("localStorage.getItem('debate29_book')")) == before
            assert minutes(words).evaluate('e => document.activeElement === e')

        en_text = {
            'audit': 'Audit the logs', 'morning': 'Time emergency vehicles',
            'none': 'nobody waited', 'all': 'every crossing takes that long',
            'none_feedback': 'Does passing mean passing immediately?',
            'all_feedback': 'How long did the other six wait?',
            'single': 'Investigate those two waits separately',
            'single_result': 'report on the two waits next week',
            'compare': 'Compare the groups before proposing a change',
            'compare_result': 'prepare a side-by-side comparison',
            'staff': 'Staffing eliminated every delay', 'evening': 'Check the evening rush',
            'outside': 'Nobody will wait over ten seconds in the evening',
            'staff_feedback': 'Do we have comparable mornings without staff?',
            'outside_feedback': 'Did the log cover the evening rush?',
            'evening_result': 'defers permanent staffing',
        }
        zh_text = {
            'audit': '查一周', 'morning': '派人到现场',
            'none': '没人等过', 'all': '每次都要等这么久',
            'none_feedback': '通过和立即通过是一回事吗？',
            'all_feedback': '另外六次等了多久？',
            'single': '逐次排查这两次等待', 'single_result': '下周公布两次等待的调查结果',
            'compare': '先比较两组，再提出改动', 'compare_result': '把两组通行记录并排比较',
            'staff': '值守解决了所有延误', 'evening': '下一班去查晚高峰',
            'outside': '晚高峰也不会有人等超过 10 秒',
            'staff_feedback': '有没有相同时段、无人值守的记录可以比较？',
            'outside_feedback': '记录覆盖晚高峰了吗？',
            'evening_result': '暂缓永久增员',
        }
        copy, translated = (en_text, zh_text) if en else (zh_text, en_text)

        def conclude(key, expected_flags):
            activate(minutes(copy[key]))
            outcome = g.locator('#city-outcome')
            assert outcome.is_visible()
            assert outcome.evaluate('e => document.activeElement === e')
            assert copy[key] in outcome.inner_text()
            assert copy[key + '_result'] in outcome.inner_text()
            assert flags() == expected_flags
            hit('#btn-lang')
            assert translated[key] in outcome.inner_text()
            assert translated[key + '_result'] in outcome.inner_text()
            assert flags() == expected_flags
            assert g.evaluate('document.documentElement.scrollWidth <= innerWidth')
            hit('#btn-lang')

        region = vote(copy['audit'])
        assert region.locator('[data-minute]').count() == 4
        wrong(copy['none'], copy['none_feedback'], [None, None])
        wrong(copy['all'], copy['all_feedback'], [None, None])
        first = 'compare' if w == 390 else 'single'
        conclude(first, ['1', None])
        assert '1/2' in region.inner_text()
        assert '2/2' not in region.inner_text()
        hit('#btn-to-hub-end')

        def hub_after_reload(ending_count):
            g.reload()
            hit('#open-hub-btn')
            summary = g.locator('#story-progress').inner_text()
            assert all(k in summary for k in ['3/3', '1/4', ending_count]), summary
            assert g.locator('[data-story] small').all_inner_texts() == ['✓'] * 3
            assert g.evaluate('document.body.scrollWidth <= innerWidth')

        hub_after_reload('1/2')
        activate(g.locator('#resume-vote'))
        region = vote(copy['audit'])
        conclude('single' if first == 'compare' else 'compare', ['1', None])
        assert '1/2' in region.inner_text()
        activate(g.locator('#city-again'))
        assert ('All three morning requests' if en else '早高峰有 3 次请求') in region.locator('b').first.inner_text()
        wrong(copy['staff'], copy['staff_feedback'], ['1', None])
        wrong(copy['outside'], copy['outside_feedback'], ['1', None])
        conclude('evening', ['1', '1'])
        assert '2/2' in region.inner_text()
        hit('#btn-back-hub')
        hub_after_reload('2/2')

        # Resume older one-ending and two-ending records written with the same flags.
        if w < 768:
            g.evaluate("localStorage.removeItem('debate28_city_0')")
            hub_after_reload('1/2')
            activate(g.locator('#resume-vote'))
            region = vote(copy['audit'])
            conclude(first, ['1', '1'])
            hit('#btn-back-hub')
            hub_after_reload('2/2')
        activate(g.locator('#btn-codex'))
        assert g.locator('#codex-q').is_visible()
        hit('#btn-close-modal')
        hit('#extras summary')
        assert g.locator('#play-four').is_visible()
        assert not errors, errors
        assert not offline or not any(r.startswith(('http:', 'https:')) for r in requests)
        print(w, en, 'three cases, both audit minutes, rejection/retry, morning route and reload PASS', flush=True)
        g.close()
