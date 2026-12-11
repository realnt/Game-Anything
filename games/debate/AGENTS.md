# Debate Arena (`games/debate`) Agent Guidelines

## Scope
- Only modify files inside `games/debate/` unless a PR explicitly updates `.github/workflows/`.
- Work on a dedicated branch per issue (e.g., `fix/debate-m1-homework-cap`); never push directly to `main`.

## Content & Bilingual Rules
- Keep `game/i18n/en.json` and `game/i18n/zh-CN.json` 1:1 in keys, quantifiers, and claim strength.
- Keep player CER and Riley's opposing CER clearly separated; verify Riley still argues against the exact same decision.
- Ensure rebuttal evidence (`e9`–`e12`) and reasoning (`r5`–`r8`) directly address Riley's actual objection without overstating simulation results.

## Verification Gate (Required Before Merge)
- Run: `npx ga verify games/debate --evidence-dir /tmp/ga-debate-qa`
- All suites (`outcome`, `dominance`, `groundTruth`, `env`, `coverage`, `mastery`, `launch`, `render`, `input`, `restart`, `coreLoop`, `i18n`, `feel`, `onboarding`, `readability`, `copy`, `firstlook`, `ux`, `notext`, `assets`, `anim`, `art`, `world`, `life`, `difficulty`, `determinism`, `spec`) must pass.
- Preserve determinism, ≤ 4 opening choices at turn 0, non-overlapping modals, and `prefers-reduced-motion`.
- Never commit `games/debate/qa/`, `package-lock.json`, or API keys/tokens.
