"""Case 01: one Lin data check; Stage 4 lead, wrong turn, and unchanged remedy."""
from itertools import product
from os import environ
from pathlib import Path

from playwright.sync_api import sync_playwright

url = environ.get(
    "DEBATE_URL",
    (Path(__file__).resolve().parents[1] / "standalone/Debate-Arena-v2.8.html").as_uri(),
)
english = {
    "labels": ("1. Survey scope", "2. Pilot experiences"),
    "other": ("1. 问卷范围", "2. 试点体验"),
    "ask": "Ask Lin · Use your one data check",
    "lead": "ask about a student’s experience",
    "no_record": "No new record yet",
    "instruction": "ask about a student’s experience",
    "notice": "Student account",
    "required": "harder to concentrate",
    "testimony": "every student",
    "review": "Decision",
}
chinese = {
    "labels": english["other"],
    "other": english["labels"],
    "ask": "问林溪 · 使用本场唯一一次数据核对",
    "lead": "追问一位学生的体验",
    "no_record": "本次未新增材料",
    "instruction": "追问一位学生的体验",
    "notice": "学生陈述",
    "required": "更难集中",
    "testimony": "人人",
    "review": "结案",
}

with sync_playwright() as p:
    executable = environ.get("CHROME_BIN")
    browser = p.chromium.launch(**({"executable_path": executable} if executable else {"channel": "chrome"}))
    for width in (390, 1280):
        for (words, en), lin_open in product(((english, True), (chinese, False)), (False, True)):
            touch = width == 390
            spent_earlier = not lin_open and touch == en
            page = browser.new_page(viewport={"width": width, "height": 844}, has_touch=touch)
            page.set_default_timeout(8000)
            page.context.set_offline(url.startswith("file:"))
            errors, requests = [], []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("request", lambda r: requests.append(r.url))
            page.goto(url)

            def hit(selector):
                target = page.locator(selector)
                (target.tap if touch else target.click)()

            def drawer():
                if touch and not page.locator("#side-col").evaluate("e => e.classList.contains('open')"):
                    hit("#btn-mob-ev")

            def close_drawer():
                if touch and page.locator("#side-col").evaluate("e => e.classList.contains('open')"):
                    hit("#btn-close-drawer")

            def evidence(record, citation=None):
                drawer()
                hit(f'[data-pres-ev="{record}"]')
                if citation is None:
                    hit("#present-submit")
                else:
                    hit(f'[data-field="{citation}"]')
                    hit("#quote-field")

            def choose(index):
                control = page.get_by_role("button", name=words["labels"][index], exact=True)
                if touch:
                    control.tap()
                else:
                    control.press("Enter")
                    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
                    assert control.evaluate("e => e === document.activeElement")
                assert control.get_attribute("aria-pressed") == "true"
                other = page.get_by_role("button", name=words["labels"][1 - index], exact=True)
                assert other.get_attribute("aria-pressed") == "false"

            def shields(count):
                assert page.locator("#shield-count").get_attribute("aria-label") == f"{count}/3"

            def check_label(words, enabled):
                button = page.get_by_role("button", name=words["ask"], exact=True)
                assert button.count() == 1, page.locator("#ask-lin").inner_text()
                assert button.get_attribute("id") == "ask-lin"
                assert button.is_enabled() == enabled
                assert page.locator(".partner-art").inner_text().endswith("1/1" if enabled else "0/1")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                return button

            def spend_data_check():
                button = check_label(words, enabled=True)
                shields(3)
                if touch:
                    button.tap()
                else:
                    button.press("Enter")
                assert not page.locator("#ask-lin").count()
                assert page.locator(".partner-art").inner_text().endswith("0/1")
                shields(3)
                assert not page.locator("dialog[open]").count()

            def forge(prefix):
                for role in ("c", "e", "r"):
                    hit(f'[data-cid="{prefix}_{role}_ok"]')
                hit("#btn-submit-forge")

            if en:
                hit("#cover-lang-btn")
            hit("#start-case1-btn")
            hit("#btn-dismiss-clerk")
            assert page.locator('[data-sidx]').all_inner_texts()==(['1. Pilot classes','2. Score report'] if en else ['1. 试点班级','2. 成绩报告'])
            check_label(words, enabled=True)
            if spent_earlier:
                spend_data_check()
            evidence("ev_schedule_notice", 1)
            assert page.locator('#stage-pill').inner_text() == '2 / 4'
            hit('[data-sidx="2"]')
            hit("#btn-hold")
            evidence("ev_tutoring_schedule", 0)
            forge("s2")
            assert page.locator('#stage-pill').inner_text() == '3 / 4'
            hit('[data-sidx="1"]')
            evidence("ev_lunch_arrival_survey")
            assert page.locator('#stage-pill').inner_text() == '4 / 4'
            assert "4 / 4" in page.locator("#stage-pill").inner_text()

            controls = page.locator(".stmt-topic")
            assert controls.all_inner_texts() == list(words["labels"])
            assert controls.first.get_attribute("aria-pressed") == "true"
            assert controls.last.get_attribute("aria-pressed") == "false"
            assert controls.evaluate_all("els => els.every(e => e.getBoundingClientRect().height >= 44)")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if spent_earlier:
                check_label(words, enabled=False)
                hit("#btn-lang")
                check_label(chinese if en else english, enabled=False)
                shields(3)
                hit("#btn-lang")
                check_label(words, enabled=False)
            elif lin_open:
                spend_data_check()
                tip = page.locator(".assist").inner_text()
                assert words["lead"] in tip
                assert words["notice"] not in tip and words["required"] not in tip
                assert "Wednesday" not in tip and "周三" not in tip
            hold = page.locator("#btn-hold")
            page.evaluate("""() => {
                window.stageFourScrolls = [];
                const scroll = window.scrollBy;
                window.scrollBy = function(options) {
                    window.stageFourScrolls.push(options);
                    return scroll.apply(this, arguments);
                };
            }""")
            for attempt in range(2):
                if touch:
                    hold.tap()
                else:
                    hold.press("Enter")
                page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
                note = page.locator(".stage-four-followup")
                assert note.count() == 1
                assert words["no_record"] in note.inner_text() and words["instruction"] in note.inner_text()
                bounds = note.evaluate("""e => {
                    const rect = e.getBoundingClientRect();
                    return { top: rect.top, bottom: rect.bottom, viewport: innerHeight,
                      header: document.querySelector('header.topbar').getBoundingClientRect().bottom };
                }""")
                assert bounds["header"] <= bounds["top"] < bounds["bottom"] <= bounds["viewport"], (
                    width, en, lin_open, attempt, bounds
                )
                assert hold.get_attribute("aria-describedby") == note.get_attribute("id") == "stage-four-followup"
                assert not note.get_attribute("role") and not note.get_attribute("aria-live")
                position = page.evaluate("scrollY")
                scrolls = page.evaluate("window.stageFourScrolls")
                if not touch:
                    assert hold.evaluate("e => e === document.activeElement")
                if attempt == 0:
                    assert len(scrolls) <= 1 and all(s["behavior"] == "instant" for s in scrolls)
                    first_scrolls, first_position = scrolls, position
                else:
                    assert scrolls == first_scrolls
                    assert abs(first_position - position) <= 1
                shields(3)
            drawer()
            assert not page.locator('[data-pres-ev="ev_lunch_student_account"]').count()
            close_drawer()

            hit("#btn-lang")
            assert controls.all_inner_texts() == list(words["other"])
            assert controls.first.get_attribute("aria-pressed") == "true"
            assert page.locator(".stage-four-followup").is_visible()
            hit("#btn-lang")
            choose(1)
            assert not page.locator(".stage-four-followup").count()
            drawer()
            assert not page.locator('[data-pres-ev="ev_lunch_student_account"]').count()
            close_drawer()
            hit("#btn-hold")
            shields(3)
            assert words["notice"] in page.locator(".feedback-panel.unlock").inner_text()
            assert not page.locator(".stage-four-followup").count()
            drawer()
            button = page.locator('[data-pres-ev="ev_lunch_student_account"]')
            assert button.count() == 1
            assert words["required"] in button.evaluate("e => e.closest('.ev-item').innerText")
            close_drawer()

            # Correct document alone is not enough; the selected testimony is still checked.
            choose(0)
            evidence("ev_lunch_student_account")
            shields(2)
            assert not page.locator("#btn-submit-forge").count()
            evidence("ev_lunch_student_account")
            shields(2)
            choose(1)
            drawer()
            if touch:
                hit('[data-pres-ev="ev_lunch_student_account"]')
                assert words["testimony"] in page.locator("#present-statement").inner_text()
                hit("#present-cancel")
                shields(2)
                hit('[data-pres-ev="ev_lunch_student_account"]')
                hit("#present-submit")
            else:
                hit('[data-sel-ev="ev_lunch_student_account"]')
                hit("#btn-obj")
                assert page.locator("#present-confirm").is_visible()
                assert words["testimony"] in page.locator("#present-statement").inner_text()
                hit("#present-submit")
            assert page.locator("#btn-submit-forge").is_visible()
            shields(2)
            forge("s4")
            assert page.locator('.last-ruling[data-completed-index="3"]').count()
            assert words["review"] in page.locator("#stage-pill").inner_text()
            stored = page.evaluate("JSON.parse(localStorage.getItem('debate29_book')).wins")
            assert stored.count("case_half_hour_morning/stage_4_every") == 1
            page.reload()
            assert page.evaluate("JSON.parse(localStorage.getItem('debate29_book')).wins") == stored
            assert not errors, errors
            if url.startswith("file:"):
                assert not any(request.startswith(("http:", "https:")) for request in requests)
            print(width, "EN" if en else "ZH", "touch" if touch else "keyboard", "Lin open" if lin_open else "Lin closed", "PASS", flush=True)
            page.close()
    browser.close()
