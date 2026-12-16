# Debate Arena handover

Baseline reviewed on 2026-12-16. For current state, check the active branch, open issues, and the actual production build separately.

## Decisions that matter

- **One motion or case at a time.** Start with the story path. Learn from the old exercises’ clarity without bringing back the old competitive score loop or mixing unrelated cases.
- **Evidence changes a decision.** In The Missing Four, checking who is behind the same daily total changes who gets help. Use that concrete choice as the model for future cases, not an extra quiz after the verdict.
- **Keep two delivery formats from one source.** The active source is [the editable campaign](../standalone/Debate-Arena-v2.8.html) on `debate/unified-v2.8`; `main` and [older entries](../RUN.md#earlier-homework-level-prototype) are different. The older content-book exporter does not export the campaign.
- **Do not overstate verification.** A regression can show a route works. Learner interest or learning transfer requires actual observation. Phone-sized Chromium is not a physical-phone run.

## Resume from here

1. [PR #69](https://github.com/realnt/Game-Anything/pull/69) was merged into the campaign branch: sound controls and evidence deselection. [PR #70](https://github.com/realnt/Game-Anything/pull/70) is a separate candidate for direct-present confirmation under [#68](https://github.com/realnt/Game-Anything/issues/68). Check current status before retesting.
2. [#64](https://github.com/realnt/Game-Anything/issues/64) records the Pages release and the remaining physical-device check. [Open the live game](https://debate-arena-53t.pages.dev/); compare the published build to the commit under test. Record language, device/browser and replay result.
3. Once those are verified, prioritise the city decision. Keep the two existing investigations; make the resource tradeoff and the effect of the final recommendation clearer before adding another mode.

Start with the [milestone checklist](TASKS.md), and use [AGENTS.md](../AGENTS.md) for reproducible checks. Leave the original vision, design and editorial history intact.
