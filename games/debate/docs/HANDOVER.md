# Debate Arena handover

Baseline reviewed on 2026-12-22. For current state, check the active branch, open issues, and the actual production build separately.

## Decisions that matter

- **One motion or case at a time.** Start with the story path. Learn from the old exercises’ clarity without bringing back the old competitive score loop or mixing unrelated cases.
- **Evidence changes a decision.** In The Missing Four, checking who is behind the same daily total changes who gets help. Use that concrete choice as the model for future cases, not an extra quiz after the verdict.
- **Keep two delivery formats from one source.** The active source is [the editable campaign](../standalone/Debate-Arena-v2.8.html) on `debate/unified-v2.8`; `main` and [older entries](../RUN.md#earlier-homework-level-prototype) are different. The older content-book exporter does not export the campaign.
- **Do not overstate verification.** A regression can show a route works. Learner interest or learning transfer requires actual observation. Phone-sized Chromium is not a physical-phone run.

## Resume here · 2026-12-22

Campaign branch `debate/unified-v2.8`, checked at `eb4785b`. [#94](https://github.com/realnt/Game-Anything/issues/94), [#96](https://github.com/realnt/Game-Anything/issues/96) and [#92](https://github.com/realnt/Game-Anything/issues/92) are closed with live evidence. For the two-entry confirmation from [#103](https://github.com/realnt/Game-Anything/pull/103), see the [matched production assets and 12 replay checks](https://github.com/realnt/Game-Anything/issues/92#issuecomment-7943925614). None of these releases delivers the new Case 01.

The Case 01 decision is **made**: [#102](https://github.com/realnt/Game-Anything/issues/102) defines 《消失的午休》, its four evidence checks and three defensible policy choices. The fixture passed independent review at `29fe0c88`. Draft [#104](https://github.com/realnt/Game-Anything/pull/104) is now a playable candidate. Its final recommendation is graded on stance, cited records, and the inferential link, not on the side chosen. A supported policy recommendation is followed by the existing independent Class B record check. Only after both does Case 02 unlock; optional drills remain optional. The existing case still plays until that change is independently verified and released. Coordinate shared-source edits with #91–#93; keep [#95](https://github.com/realnt/Game-Anything/issues/95) behind #91’s checkpoint.

Keep formal deployment, [physical phones (#64)](https://github.com/realnt/Game-Anything/issues/64) and [learner observation (#97)](https://github.com/realnt/Game-Anything/issues/97) separate. See the [checklist](TASKS.md) and [contributor guide](../AGENTS.md).

**How to review #104:** Run `node --test games/debate/tests/*.test.mjs`, build both formats, and run `unified-smoke.py` and `lunch-legacy-smoke.py` against each build. These pin the same-stance counterexamples, different valid recommendations, unchanged downstream endings, existing snapshots and book-only saves. The latter must never receive survey testimony from a new case they did not play. `stage-four-lead-smoke.py` and `reasoning-feedback-smoke.py` cover wrong/repeated attempts, free follow-ups, touch and keyboard. These are developer checks; independent G2, owner release where applicable and G3 are separate.

**#104 playtest follow-up:** In the conditional lunch recommendation, the two-exam record and extra tutoring timetable cannot establish lunchtime arrangements or student experience. After an unsupported submission, explain the mismatch and offer an in-view **Revise my evidence** action without discarding the learner’s position or reason. The six built-in four-stage hearings (50 named testimony selectors) now advance after a correct ruling; Case 02’s separate four quotes also use neutral bilingual labels. Run `cases-smoke.py`, `build-smoke.mjs` and `unified-smoke.py` (also `DEBATE_NARROW=1`) to replay the changes. This is preview work, not a release or a real learner/device sign-off.
