# Debate Arena / 辩论竞技场

## Debate Arena 2.9.6 releases

Use the repository root on `debate/unified-v2.8`. Both builds read the standard
`games/debate/standalone/Debate-Arena-v2.8.html`. The filename is historical.
Each command replaces only its own output directory.

```sh
npm ci --include=dev
npm run build
npm run build:offline
```

Serve `dist/` over HTTP. Keep its hashed assets beside `index.html`. The classic
investigation loads on demand. For offline play or a Release attachment, share
only `dist-offline/OPEN_ME.html` and open it directly in a browser. Progress uses
browser storage and may differ between web origins and local file paths.

### Git hosting

Connect the repository using the host’s GitHub integration and grant it access
to this repository. Select production branch `debate/unified-v2.8` and leave
the root directory at the repository root. Only the output directory should
be published. A private repository does not restrict access to the hosted game
or hide the JavaScript and game data downloaded by visitors.

| Setting | Cloudflare Pages | Vercel |
| --- | --- | --- |
| Framework preset | None | Other |
| Build command | `npm run build` | `npm run build` |
| Output directory | `dist` | `dist` |
| Node.js | Environment variable `NODE_VERSION=26.15.0` | Project Settings → Node.js Version → `26.x` |

Use the host’s default dependency installation with development dependencies
enabled. If overriding the install command, use `npm ci --include=dev` so
esbuild is present. No runtime server or environment secrets are needed.

After both builds, run `node games/debate/tests/build-smoke.mjs` with Playwright
Chromium installed or set `CHROME_BIN` to an existing Chromium executable.
The check serves the web output over loopback and opens the offline output
with networking disabled. It covers both languages and two viewport sizes.

## Earlier homework-level prototype

Open `games/debate/game/index.html` directly, or run
`node harness/cli/ga.mjs serve games/debate` from the repository root and open
`game/index.html`. No connection is needed for direct file play. Add `?lang=en`
or `?lang=zh-CN`, or switch languages inside the game without resetting progress.

The homework-cap case has three levels. In the first, pick the record that tested
the cap. In the second, address Chen Rui’s project objection with specific
evidence and reasoning. In the third, press Chen Rui for the written rule,
then present the relevant record. An accepted challenge adds his original and
corrected wording to the completion record. Wrong answers explain the gap and let you retry. The
prior five-round Arena is not a player mode.

## Authoring and review

Edit both language versions in `content/homework-levels.json`, then run
`node games/debate/scripts/bundle-levels.mjs`. Keep the generated `game/rules.js`
with the source. Earlier reusable topic material remains in `content/cases.json`,
but it is not presented in this build. Check whether each record answers the
exact question, and whether the strongest conclusion stops where the evidence
stops. Do not copy a hypothetical classroom record as real research.

Run `node --test games/debate/tests/*.test.mjs`. To exercise the entry itself,
run `node games/debate/tests/level-browser-smoke.cjs <game URL>` with Playwright
Chromium available. The older tests are for the archived Arena rules fixture;
they are not evidence that the old UI ships.

After a case merge, export `node games/debate/scripts/export-content-book.mjs <merged-commit>`.
Replace only the revision-marked Current Content section of the private Content
Book, preserving all review notes and proposals.

## Fallacy practice

After the homework-case result, choose **Spot the flaw** to enter the new
practice. Guided practice first introduces a pattern with a different example,
then asks where the argument breaks and, for an actual flaw, what specifically
went wrong. Completing the guided set unlocks the four-choice check. Missed
patterns can be reviewed with a different argument; attempt statistics stay in
this browser when local storage is available. Practice results never gate or
change homework-case completion.

Edit `content/fallacies.json` and run
`node games/debate/scripts/bundle-fallacies.mjs`. Keep the generated browser
data with the source. To verify the live flow, run
`node games/debate/tests/fallacy-browser-smoke.cjs <game URL>`.
