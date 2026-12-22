# Debate Arena technical design

## Product model

The campaign is a sequence of cases, not a score target. The learner should know how to ask a question or present a record without being told which record wins. The argument should be as strong as the evidence permits: accepting a supported statement or withholding judgment can be right, just as rebutting an unsupported claim can be right.

| Route | What changes the decision |
| --- | --- |
| Half an Hour Later | Compare the scope of a notice, question what else changed between groups, and cite an actual counterexample. Pressing a particular statement can uncover evidence required by a later CER. |
| The Missing Four | The same total may describe the same students, changing students, or students whose identities cannot be established. The record changes the appropriate recommendation for four tutoring seats. |
| The Phantom Surge | Separate totals from time windows and legal access from observed passage. The final vote already offers an emergency-entry audit and staffed observation; each produces a different record and follow-up. |

Keep school debates and the Fallacy Guide available without requiring them to progress. Preserve optional warm-ups and the classic investigation as side activities, not an old Arena score loop in the campaign.

## Architecture and artifacts

| Component | Interface / responsibility |
| --- | --- |
| [Editable campaign HTML](../standalone/Debate-Arena-v2.8.html) | Self-contained browser UI, authored content, deterministic scoring for a given submission and case variant, local state and audio. Its embedded `builtin-cases-json`, `codex-json` and `arena-json` provide case, fallacy and warm-up records. The native second-case registers, school debate variants and parts of the city vote are also authored in script; they are not generated from the old packs. |
| [Build script](../build.mjs) | Both npm scripts read the same source. Web output contains `index.html` plus hashed CSS, JS and image assets; the classic investigation loads on demand. Offline output is just `OPEN_ME.html`, with the equivalent assets and investigation embedded. Both remove embedded QA controls and test code and build without source maps. |
| [Local state and exports](../standalone/Debate-Arena-v2.8.html) | Current testimony, draft and evidence selection are session state. Campaign wins, case endings, selected preferences and local profile data use browser storage; reload coverage applies to earned records, not every mid-hearing draft. Author tools use `?tools=1`; JSON import validates a local case and stores it in that browser. Log export is a local file action, not an analytics upload. |
| [Earlier structured packs](../content/) | `homework-levels.json`, `fallacies.json` and `cases.json` support the older browser entry, generated bundles or editorial reference. The older locale pair uses `en.json` and `zh-CN.json`; it is not the campaign’s in-file bilingual source. Do not treat a change in these packs as a release change unless the active entry demonstrably reads it. |

The release is static. Cases and outcomes are authored, and play does not depend on a backend, external AI or an account. Public web assets are visible to players. Use fictional records and avoid personal data in content or testing.

## Case and interaction contracts

- **Case records:** identify cases, stages, statements, evidence, facts and cards by stable IDs. A stage references a current target statement and a supporting record. A statement can unlock evidence or reveal a fact. A valid CER combination references one claim, record and reasoning card and any prerequisite facts. For the campaign, author both `zh` and `en` values.
- **Trial flow:** choose the active statement → press or inspect → present an unlocked exhibit → resolve the statement or build a CER → show the original and revised record → progress to the next stage. Some evidence first opens a field-citation or two-record exercise. The first case has a closing review; the city case then leads to the vote.
- **Cost and feedback:** reading, pressing, arranging valid cards in the wrong order, and repeating an identical rejected submission are not new penalties. A new unsupported submission may spend one of three credibility shields. Recess restores shields without discarding the current stage, evidence or draft. A relevant record can still be insufficient to establish cause; feedback should explain the missing comparison.
- **Presentation:** selected evidence can be deselected. The [#68](https://github.com/realnt/Game-Anything/issues/68) dialog shows the statement and exhibit. Cancel or Escape preserves both without penalty. Confirming submits the pair for normal evaluation.
- **Layout and state:** desktop uses a side case file; the phone drawer must let the reader see the active statement, act or close it, and return to the same place. Language changes retain in-session selections. Keep dialog focus sane, buttons usable by touch or keyboard, and support reduced motion. Missing browser storage can prevent reliable persistence; separate web origins or file locations do not share progress.

## Acceptance for a change

1. Both locales allow the same argument and preserve quantities, scope and source. A changed fact can change the supported conclusion. A wrong exhibit cannot be accepted simply because it concerns the topic.
2. On web and offline at phone and desktop sizes, follow the intended path and at least one relevant negative path without hidden controls, horizontal overflow, state loss or wrong penalties.
3. Play through the applicable story result, check earned records after reload and distinguish browser simulation from physical-device or learner checks. Keep production verification tied to the build that actually deployed.
4. The [#74](https://github.com/realnt/Game-Anything/issues/74) council choices show time and coverage before revealing the result. With [#77](https://github.com/realnt/Game-Anything/issues/77), the weekly audit supports either investigating the two long waits individually or comparing them with the six faster crossings. Show different follow-up actions without asserting cause. Reject either extreme claim with specific feedback and allow retry. Keep the morning route unchanged. Both audit actions count toward the same existing ending. Preserve `debate28_city_0`, `debate28_city_1` and [#61](https://github.com/realnt/Game-Anything/issues/61) resume.

## Approved design · 2026-12-22 · Pending delivery

- #91 and #95. Resume only a validated local checkpoint. Preserve spent shields, evidence, help, phase and earned results. Distinguish restart from recovery. Never infer a new save from a completion flag. Use one recommendation on cover, hub and verdict.
- #92. Both ways to present a record share one explicit commitment. Direct presentation remains cancellable. Where citation is required, use the final citation action without an extra dialog. Preserve free exploration, original penalties and answer integrity.
- #93. Prioritise the testimony, characters and reachable actions. Keep desktop side file, mobile drawer, first-use cost cue, keyboard access and reduced motion.
- #94 and #96. Keep level-based CER choices and optional fallacy practice. Explain the reasoning gap without giving away the answer. Distinguish exposure, attempts and independent success where observed.
- Case 01 story conditions remain undecided. Preserve all facts and IDs pending a separate decision. No new scoring, mode, story or deployment is authorized here.
