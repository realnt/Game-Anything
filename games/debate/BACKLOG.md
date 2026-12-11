# Debate Arena fix backlog

Found in the playability audit of `793a11d`. GitHub Issues is the source of truth: [DA-1](https://github.com/realnt/Game-Anything/issues/1), [DA-2](https://github.com/realnt/Game-Anything/issues/2), [DA-3](https://github.com/realnt/Game-Anything/issues/3), [DA-4](https://github.com/realnt/Game-Anything/issues/4).

## DA-1: prevent draft-only wins and finish the five-round match

Status: Fixed. Regression tests cover draft-only attempts, valid and invalid submissions, terminal scoring and passing.

**Observed on `793a11d`:** Place a complete CER draft (90 points), clear it, then replay it. The match ends in round 1 at 180 points without a submission. On the ordinary path, a submitted CER plus a correct counter and one extra Claim ends the match in round 2.

**Acceptance:** Drafting and clearing do not change either score. Only submitted arguments can earn CER points. An incomplete or mismatched submission cannot count as a valid argument. The planned five rounds complete before a victory is awarded, and a player cannot win without a valid CER submission. Add deterministic regressions for the old win path and terminal scoring.

## DA-2: require a named fallacy diagnosis in scored play

Status: Fixed. Scored play requires a named counter and explains the result.

**Observed on `793a11d`:** Open Challenge and choose the generic Counter Fallacy button. The game accepts it and awards +15 with no diagnosis.

**Acceptance:** Scored challenges require selecting the named fallacy. A correct named choice is rewarded, a wrong one or skip is not; the rules, browser controls, informed baseline and verification agree. Provide a brief explanation after the choice.

## DA-3: make a full match playable on a narrow phone

Status: Fixed. Full matches and restart verified on narrow mobile layouts in both languages and on desktop.

**Observed on `793a11d`:** At 390 × 844 in Chromium mobile emulation, selecting cards puts Present Argument above the viewport in English and Chinese. The page cannot scroll to reach it.

**Acceptance:** On desktop and narrow mobile layouts, reach the hand, submit an argument, answer a fallacy, complete a match and restart through the visible controls. Verify English and Simplified Chinese without forced clicks.

## DA-4: implement distinct judge scoring and explain feedback

Status: Fixed. Three separate scores and bilingual reasons are shown for each submitted argument.

**Observed on `793a11d`:** Matching-topic combinations receive the same score despite different card values. The three judges are drawn, but do not independently review a submission as described by the design.

**Acceptance:** Three named judges each assess a different dimension: claim clarity, evidence relevance, or the reasoning link. Show a bilingual score breakdown and a concrete reason for accepted, incomplete and mismatched submissions. Tests distinguish same-topic from off-topic evidence and reasoning without claiming open-language semantic evaluation.

## After these fixes

Run a first-time student playtest and a new-prompt transfer check. Browser and rules tests do not establish learning.
