# Debate Arena / 辯論競技場

Run `node harness/cli/ga.mjs serve games/debate` from the repository root and open `game/index.html`. Add `?lang=en` or `?lang=zh-CN` to switch languages.

## How to Play
1. **Build Arguments:** Combine a **Claim** (主張), **Evidence** (證據), and **Reasoning** (推理) card to form an airtight CER argument.
2. **Persuade Judges:** A panel of 3 judges (Logic Larry, Empathy Emma, Fact-Checker Pam) score claim clarity, evidence relevance, and the reasoning link separately. A complete, aligned submission earns the points; the rubric explains gaps on any submission.
3. **Counter Fallacies:** When your opponent attacks with logical fallacies (*Strawman*, *Slippery Slope*, *Ad Hominem*), spot them and choose the specific fallacy and read the explanation before continuing.

## Regression checks
Run the rules tests with `node --test games/debate/tests/*.test.mjs` from the repository root.
With the game served and Playwright Chromium installed, run the keyboard smoke check with
`node games/debate/tests/keyboard-smoke.cjs http://127.0.0.1:8000/game/index.html` (use your server's port).

Opening `games/debate/game/index.html` directly also works with both interface languages. When editing the locale JSON files, run `node games/debate/scripts/bundle-locales.mjs` from the repository root to refresh the offline translation bundle.
