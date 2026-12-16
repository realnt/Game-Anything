# Debate Arena / 异议！辩论法庭

A browser game for practising evidence-based argument in English and Simplified Chinese. Challenge a specific statement, find the record that matters, and build a claim–evidence–reasoning (CER) argument. When the evidence changes, revise the decision rather than just earning a point.

## Play

- **Web:** [Open Debate Arena](https://debate-arena-53t.pages.dev/). Select **Start hearing** for the first case or open the hub for other cases and practice.
- **Offline:** Open the generated `dist-offline/OPEN_ME.html` directly in a browser. It is a single file and needs no server or internet.
- **Editable preview:** On [`debate/unified-v2.8`](https://github.com/realnt/Game-Anything/tree/debate/unified-v2.8/games/debate), open [`standalone/Debate-Arena-v2.8.html`](standalone/Debate-Arena-v2.8.html) as a local file. The filename is historical. It is the source for both release outputs, not a release status or version label.

The three story cases are **Half an Hour Later** (晚半小时的早晨), **The Missing Four** (消失的四人), and **The Phantom Surge** (幽灵拥堵). They use fictional records. School debates, the Fallacy Guide and other short activities are optional. The earlier [homework prototype](game/index.html) and [standalone hearing](standalone/Debate-Arena-Hearing.html) are reference builds, not the current release entry. The repository’s default `main` is not the campaign release branch.

## Build locally

From the **repository root**, checked out on `debate/unified-v2.8` or a branch based on it:

```sh
npm ci --include=dev
npm run build
npm run build:offline
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open [the local web build](http://127.0.0.1:4173/) or open `dist-offline/OPEN_ME.html` from the filesystem. Keep the web assets next to `dist/index.html`. Progress is stored by the browser, so a different browser, site origin or offline file location may not see it.

## Contribute

- [AGENTS.md](AGENTS.md): issue workflow, commands, checks and release handoff.
- [Design](docs/DESIGN.md): runtime, data, state and acceptance.
- [Tasks](docs/TASKS.md): near-term milestone checklist; [GitHub Issues](https://github.com/realnt/Game-Anything/issues) tracks current status.
- [Handover](docs/HANDOVER.md): why there are multiple builds and what remains unverified.
