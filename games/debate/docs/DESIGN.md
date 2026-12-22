# Debate Arena technical design

## Product model

The campaign is a sequence of cases, not a score target. The learner should know how to ask a question or present a record without being told which record wins. The argument should be as strong as the evidence permits: accepting a supported statement or withholding judgment can be right, just as rebutting an unsupported claim can be right.

| Route | What changes the decision |
| --- | --- |
| Half an Hour Later (current Case 01; approved replacement below) | Compare the scope of a notice, question what else changed between groups, and cite an actual counterexample. Pressing a particular statement can uncover evidence required by a later CER. |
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
- **Trial flow:** choose the active statement → press or inspect → present an unlocked exhibit → resolve the statement or build a CER → show the original and revised record → progress to the next stage. Where the stage calls for a citation, the field or pair selection is the final submission, not an extra dialog for only the right answer. The first case has a closing review; the city case then leads to the vote.
- **Cost and feedback:** reading, pressing, arranging valid cards in the wrong order, and repeating an identical rejected submission are not new penalties. A new unsupported submission may spend one of three credibility shields. Recess restores shields without discarding the current stage, evidence or draft. A relevant record can still be insufficient to establish cause; feedback should explain the missing comparison.
- **Presentation:** Case File and Objection show the same statement, selected exhibit and possible cost before committing. Direct presentation is cancellable; when the stage requires a quote, citing it is the only final action. Browsing, cancelling and retrying the same mistake do not spend an extra shield. See [#92](https://github.com/realnt/Game-Anything/issues/92).
- **Layout and state:** desktop uses a side case file; the phone drawer must let the reader see the active statement, act or close it, and return to the same place. Language changes retain in-session selections. Keep dialog focus sane, buttons usable by touch or keyboard, and support reduced motion. Missing browser storage can prevent reliable persistence; separate web origins or file locations do not share progress.

## Acceptance for a change

1. Both locales allow the same argument and preserve quantities, scope and source. A changed fact can change the supported conclusion. A wrong exhibit cannot be accepted simply because it concerns the topic.
2. On web and offline at phone and desktop sizes, follow the intended path and at least one relevant negative path without hidden controls, horizontal overflow, state loss or wrong penalties.
3. Play through the applicable story result, check earned records after reload and distinguish browser simulation from physical-device or learner checks. Keep production verification tied to the build that actually deployed.
4. The [#74](https://github.com/realnt/Game-Anything/issues/74) council choices show time and coverage before revealing the result. With [#77](https://github.com/realnt/Game-Anything/issues/77), the weekly audit supports either investigating the two long waits individually or comparing them with the six faster crossings. Show different follow-up actions without asserting cause. Reject either extreme claim with specific feedback and allow retry. Keep the morning route unchanged. Both audit actions count toward the same existing ending. Preserve `debate28_city_0`, `debate28_city_1` and [#61](https://github.com/realnt/Game-Anything/issues/61) resume.

## Approved next changes · 2026-12-22

**Case 01: 《消失的午休》 (AP-01, [#102](https://github.com/realnt/Game-Anything/issues/102)).** The revised case is playable on the #104 candidate; production is a separate gate. As student representative, weigh a 07:30 → 08:00 arrival against lunch shortened from 60 to 30 minutes; dismissal stays at 16:30 and lesson time is unchanged. Only one class piloted the timetable, and only that class added two tutoring sessions per week. Scores rose 72 → 80 versus 72 → 74; neither later arrival nor tutoring is proven to have caused the rise. Morning sleep is an opportunity, not a guaranteed benefit.

The four stages of the hearing test, in order: who the pilot represents; what the score comparison can establish; what a survey about later arrival alone actually asked; and whether one documented counterexample defeats “everyone benefited.” Conditional rollout with safeguards, opposing immediate rollout and continuing a controlled pilot must each be defensible with relevant evidence and reasoning. Choosing a position alone is not a win. Keep the case ID and earned progress; never reinterpret a saved sign-up sheet as the new survey.

- [#91](https://github.com/realnt/Game-Anything/issues/91) and dependent [#95](https://github.com/realnt/Game-Anything/issues/95): resume only a validated local checkpoint, preserving shields, evidence, help and phase. Recovery is not restart. Recommend the same next action on the cover, hub and verdict.
- [#93](https://github.com/realnt/Game-Anything/issues/93): prioritise testimony, characters and reachable courtroom actions. Retain the desktop file, mobile drawer, first-use cost cue, keyboard access and reduced motion.

A correct evidence ruling advances immediately to the next testimony, not through a separate ‘Next Stage’ button. Keep its corrected line visible, with the source, correction and reasoning available for rereading. The final recommendation, independent Class B check, and City vote still require the learner’s input. Testimony selectors use a number plus a short neutral topic in the active language, never a clue to which statement is wrong.
