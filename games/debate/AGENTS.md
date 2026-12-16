# Debate Arena contributor guide

## Scope and issue workflow

- Work in `games/debate/` unless the issue expressly includes a wider repository change. Check the current base: campaign work targets `debate/unified-v2.8`, not `main`.
- Before editing, create or reuse an issue with an observable acceptance check. Use a dedicated branch, include the issue number in commits, and link the PR. Keep the issue open until all agreed checks pass. When closing, add a Chinese **修复说明** with what was wrong, what changed and how it was verified.
- Treat GitHub as the record of code, issues and test evidence. Keep detailed editorial design and discussion outside this public repository; never add private document URLs, transcripts, learner data or credentials.
- Preserve the three-case campaign and optional practice. Keep Chinese and English facts, scope, quantities and answer strength equivalent. Keep case, statement, evidence, motion and card IDs stable wherever saved results or references depend on them.

## Development and verification

Run from the **repository root**. Use the locked npm dependencies and include dev dependencies. Node 26.15.0 is the documented Cloudflare production setting; report the version actually tested.

```sh
npm ci --include=dev
npm run build
npm run build:offline
node --test games/debate/tests/*.test.mjs
npx playwright install chromium
node games/debate/tests/build-smoke.mjs
```

If Chromium is already installed, set `CHROME_BIN` to its executable for `build-smoke.mjs` instead of downloading it. The smoke test serves `dist/` on loopback and opens the packaged HTML with networking disabled. Keep both output paths separate; each build replaces only its own output.

| Change | Additional checks |
| --- | --- |
| Documentation only | Check relative links, commands and the active branch. No build artifact or product change belongs in the PR. Report any product checks run as baseline tests. |
| Campaign mechanics, navigation or content | Play the affected acceptance path in both languages at phone and desktop widths. Use [`unified-smoke.py`](tests/unified-smoke.py) for the full editable offline campaign through the final vote and reload (Python Playwright and Chrome). Run the matching case, layout, profile or credibility smoke when changing that behavior. |
| Earlier homework or stand-alone fallacy material | Edit the appropriate JSON under [`content/`](content/); run [`bundle-levels.mjs`](scripts/bundle-levels.mjs) or [`bundle-fallacies.mjs`](scripts/bundle-fallacies.mjs) and check the generated browser files. Use the matching older-entry tests in [RUN.md](RUN.md); these do not verify the campaign. |
| Earlier motion pack | Pair content and generated output; run `node games/debate/scripts/check-case-ids.mjs "$BASE_REF"` with `BASE_REF` set to the tested base ref or commit. That check covers the older motion/card pack, not every ID in the campaign HTML. |

For player-facing changes, verify the visible controls, keyboard or touch paths as relevant, cancellation and wrong attempts, locale switching, the correct route, and saved records after reload. State which paths ran against source, release build or production. Emulator widths are not physical-device evidence. Optional learner observation measures experience; it is not a software build gate.

## Release and content handoff

- Follow [RUN.md’s hosting setup](RUN.md#git-hosting): the production branch is `debate/unified-v2.8`, the repository root is the build root, and only `dist/` is the web publish directory. No app secrets are needed to play. Do not publish the editable test source, raw source maps, repository documents, or offline development assets with the web build.
- Keep source and artifacts tied to a commit. A merged PR and an available Pages deployment are separate facts; verify the actual published build before claiming an issue is fixed in production.
- For merged changes to the **earlier homework/fallacy packs**, `node games/debate/scripts/export-content-book.mjs "$MERGED_COMMIT"` produces a revision-pinned excerpt. The exporter does not extract the current campaign. Update only the marked current-content excerpt if it applies and leave editorial notes, previous versions and proposals intact. A docs-only change must not refresh the book.
