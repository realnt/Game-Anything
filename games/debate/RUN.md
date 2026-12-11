# Debate Arena / 辯論競技場

Run `node harness/cli/ga.mjs serve games/debate` from the repository root and open `game/index.html`. Add `?lang=en` or `?lang=zh-CN` to switch languages.

Opening `games/debate/game/index.html` directly also works with both languages. When editing locale JSON, run `node games/debate/scripts/bundle-locales.mjs` from the repository root to refresh the offline bundle.

Each match uses fictional evidence, nine repeatable topics and alternative evidence cards. Ordinary replays deal a new hand and vary the fallacy order. Add `?seed=1` (or `&seed=1` after the language) when you need a repeatable test.

## How to Play
Read the motion and Riley Chen’s opposing stance before drafting. Choose a different motion before selecting a card. A matching rebuttal evidence/reasoning pair that addresses the objection adds a bonus. Use **Round history** to review both sides during the match or from the verdict.

1. **Build Arguments:** Combine a **Claim** (主張), **Evidence** (證據), and **Reasoning** (推理) card to form an airtight CER argument.
2. **Persuade Judges:** A panel of 3 judges (Logic Larry, Empathy Emma, Fact-Checker Pam) score claim clarity, evidence relevance, and the reasoning link separately. A complete, aligned submission earns the points; the rubric explains gaps on any submission.
3. **Hear the Opponent:** Every round has a response about your debate topic. After a valid CER, choose the fallacy (or No Fallacy for a sound response) and read the explanation. The opponent earns points only on their turn.

## Regression checks
Run the rules tests with `node --test games/debate/tests/*.test.mjs` from the repository root.
With the game served and Playwright Chromium installed, run the keyboard smoke check with
`node games/debate/tests/keyboard-smoke.cjs http://127.0.0.1:8000/game/index.html` (use your server's port).

Replay smoke check (also accepts a `file://` game URL):
`node games/debate/tests/replay-smoke.cjs http://127.0.0.1:8000/game/index.html`.

Motion and transcript check:
`node games/debate/tests/motion-smoke.cjs http://127.0.0.1:8000/game/index.html`.

## Edit the case content

`content/cases.json` is the source for motions, player CER cards, opponent replies,
and the Evidence Challenge record and dialogue. Edit both languages together.
Keep motion and card IDs stable, and append new cards rather than reordering them:
array positions still map to existing replay action IDs. The accepted/rejected
combinations describe representative behavior checked by tests. General UI strings
remain in `game/i18n/*.json`.

After editing the pack, run `node games/debate/scripts/bundle-cases.mjs` from the
repository root and commit the updated `game/cases.bundle.js` with the source.
The bundle enables direct file play without fetching the source JSON. Then run
the rules tests above.

### Case review and Content Book refresh

1. Propose copy or fact changes in the Content Book's editorial notes or a GitHub
   issue. Review whether each evidence card supports the exact claim, not just the
   topic, and compare both languages with each other.
2. Edit `content/cases.json`, regenerate its bundle, and run the rules tests.
   From repo root run `node games/debate/scripts/check-case-ids.mjs origin/main`
   before merging; it guards the IDs, topic assignments and replay order. Review
   the diff and try a supported and a rejected argument in both locales.
3. After a case merge, run
   `node games/debate/scripts/export-content-book.mjs <merged-commit>`.
   It reads the committed case pack, not uncommitted edits, and prints the
   source revision. Replace only the generated **Current Content / 当前发布内容**
   section through **End Current Content / 当前发布内容结束** in the existing
   Content Book. Leave earlier snapshots, notes and proposals untouched. Check the
   commit line and the changed card in both languages after pasting.
