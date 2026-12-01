# RangeBoard verification guide

Commands, test suites, parity rules, and browser verification procedures for current
development.

## Commands

Use Node.js 22.12+ (`.nvmrc` selects Node 22) and `npm ci` with the committed lockfile.

| Command | Purpose |
| --- | --- |
| `npm run dev -- --port <port> --strictPort` | Start Vite on an explicit port |
| `npm run typecheck` | Type-check application and colocated TypeScript tests |
| `npm test` | Run all Vitest tests under `src/` |
| `npx vitest run --dir src <file>` | Run one test file (`-t 'pattern'` filters test names) |
| `npm run lint` | Run oxlint (do not add to existing fast-refresh warnings) |
| `npm run format` / `npm run format:check` | Write or check Prettier formatting (`prettier.config.mjs`) |
| `npm run build` | TypeScript project build and Vite production bundle |
| `npm run schema:generate` / `npm run schema:check` | Regenerate or verify `src/io/runtimeSchema.ts` after domain type changes |
| `npm run library:build` / `npm run priors:build` | Compile `data/library` into `seedLibrary.generated.ts` / derive `classPriors.generated.ts` |
| `npm run library:check` | Verify generated library, priors, and library data health |
| `npm run docs:check` | Run Markdown lint, relative link check, index placement, and source-review fingerprints |
| `npm run docs:review -- <doc> --note "..."` | Record a source review in `docs/maintenance.json` after verifying inputs |
| `npm run test:docs` | Test documentation maintenance failure paths |
| `npm run evidence:report` / `npm run check:evidence` | Measure `docs/field-te/evidence` and reject duplicate or oversized (>512 kB) uncompressed JSON |
| `npm run test:evidence` | Test evidence gate and capture helper |
| `npm run check:silent` | Reject hidden-failure patterns on lines added vs `main` (`--base <ref>`, `--staged`) |
| `npm run check:silent:all` | Report silent-failure patterns across all tracked source files without failing |
| `npm run test:silent` | Run ast-grep rule tests (`scripts/silent/rule-tests`) and silent-gate script tests |
| `npm run hooks:install` | Opt-in pre-commit hook running `check:silent --staged` |
| `npm run check:entry-graph` / `npm run test:entry-graph` | Verify static import freeze from `src/main.tsx` (`scripts/entry-graph.json`) |
| `npm run check:bundle` / `npm run test:bundle` | Verify `dist/` gzip-9 budgets (380 kB entry, 400 kB initial JS+CSS) and frozen preloads |
| `npm run test:e2e` | Run Playwright shell spec (`scripts/e2e/board-shell.e2e.mjs`, `E2E_URL` default port 5377) |
| `npm run engine:build` / `npm run test:engine` | Build headless engine bundle and verify CLI parity against in-process summary |
| `npm run engine -- <scenario.json> --replicates N --seed S --out run.json [--overrides overrides.json]` | Run headless Monte Carlo ensemble over worker threads |
| `npm run check` | Full local gate: docs, evidence, silent/bundle/entry-graph/engine tests, library, typecheck, schema, Vitest, lint, format, build |

### Gate notes

- **Bundle & entry graph:** `npm run check` includes `check:entry-graph` and `test:bundle`,
  but does **not** run `check:bundle`. Run `npm run build && npm run check:bundle` for any
  change affecting entry or shared modules. `check:entry-graph` walks static value imports
  from `src/main.tsx` (ignoring type-only imports, `import()`, and `new Worker(...)`) against
  `scripts/entry-graph.json`; never run `--write` without user approval.
- **Silent-defect gate:** `npm run check` runs `test:silent` (rule tests), while CI and
  pre-commit run `check:silent` on changed lines. Intentional matches require
  `// silent-ok: <reason>` on the line, line above, or inside the matched block. Domain
  terms (`RF silent`, `jam-degraded`) and explicit negations (`never silent`) are exempt on
  their line. Each rule in `scripts/silent/rules/` has a `-tsx` twin; keep them identical
  and keep `WEASEL_WORD` in `scripts/check-silent.mjs` in sync with `weasel-word.yml`.
- **Documentation gate:** Documentation-only edits require `npm run docs:check` (plus
  `npm run test:docs` if `scripts/check-docs.mjs` changes). Review affected inputs and run
  `npm run docs:review` per [WORKFLOW.md](WORKFLOW.md#documentation-maintenance).

## Test suites by subsystem

Run focused suites with `npx vitest run --dir src <files>`.

| Subsystem | Key test files |
| --- | --- |
| Geometry & math | `geometry/geo.test.ts`, `geometry/slant.test.ts`, `geometry/measure.test.ts`, `analysis/stats.test.ts` |
| Sensor & target physics | `playback/clock.test.ts`, `playback/flight.test.ts`, `playback/flight.verify.test.ts`, `analysis/radarPd.test.ts`, `playback/radarDwell.test.ts`, `playback/radarDwell.verify.test.ts`, `analysis/rfLink.test.ts`, `analysis/rfLink.verify.test.ts`, `analysis/sensorEnv/rf.test.ts`, `analysis/sensorEnv/eoir.test.ts`, `analysis/sensorEnv/eoir.verify.test.ts`, `analysis/sensorEnv.test.ts` |
| Effectors & engagement | `playback/ballistics.test.ts`, `playback/pk.test.ts`, `playback/pk/beam.test.ts`, `playback/pk/beam.verify.test.ts`, `playback/kinetic.verify.test.ts`, `playback/kinetic.horizon.test.ts`, `playback/directedEnergy.test.ts`, `playback/hpm.test.ts`, `playback/intercept.test.ts`, `playback/shot.test.ts`, `playback/attrition.test.ts`, `playback/sim.test.ts`, `playback/deadTimes.test.ts`, `playback/killClip.test.ts` |
| Tracks, fusion & C2 | `playback/kalman.test.ts`, `playback/tracker.test.ts`, `playback/fusion.test.ts`, `playback/classification.test.ts`, `playback/falseTracks.test.ts`, `playback/operator.test.ts`, `playback/attrition.operator.test.ts`, `playback/trackEstimateView.test.ts`, `playback/policy.test.ts`, `playback/scanModel.test.ts` |
| Monte Carlo, sweeps, sensitivity & placement | `playback/mcRun.test.ts`, `playback/workerPool.test.ts`, `playback/workerSlot.test.ts`, `playback/workerGraph.test.ts`, `playback/mergeSummaries.test.ts`, `playback/sampling.test.ts`, `playback/morris.test.ts`, `playback/sobol.test.ts`, `playback/mc.worker.stages.test.ts`, `playback/sweepFactors.test.ts`, `playback/mcRun.sweep.test.ts`, `playback/mc.worker.sweep.test.ts`, `playback/optimize/loop.test.ts`, `playback/optimize/gp.test.ts`, `playback/optimize/polygon.test.ts`, `playback/optimize/client.test.ts`, `playback/optimize.worker.test.ts`, `playback/optimizeTypes.test.ts` |
| Numerical parity (protected) | `playback/estimate.parity.test.ts`, `playback/sensitivity.parity.test.ts`, `playback/sensitivity.responses.test.ts` |
| Sampled trial & telemetry | `playback/trial.test.ts`, `playback/trial.worker.test.ts`, `playback/trialClient.test.ts`, `playback/retainTrial.test.ts`, `playback/trialTrackState.test.ts`, `playback/trialSweepAt.test.ts`, `analysis/trialResult.test.ts`, `analysis/trialSeries.test.ts`, `analysis/runTimeline.test.ts`, `analysis/fidelity.test.ts`, `analysis/parameterBasis.test.ts`, `analysis/uncertainty.test.ts`, `analysis/calibrate.test.ts` |
| Store, state & persistence | `state/store.test.ts`, `state/store.analysis.test.ts`, `state/store.trial.test.ts`, `state/store.sweep.test.ts`, `state/store.sobol.test.ts`, `state/scenarioInstall.test.ts`, `state/playbackCommands.test.ts`, `state/baseline.test.ts`, `state/overrides.test.ts`, `state/trialSelectors.test.ts`, `state/useTrialResult.test.ts`, `state/validity.test.ts`, `model/libraryLifecycle.test.ts`, `model/seedLibrary.test.ts`, `io/autosave.test.ts`, `io/persist.test.ts`, `io/runStore.test.ts`, `io/runExport.test.ts`, `io/trialExport.test.ts`, `io/exportCsv.test.ts`, `io/exportSqlite.test.ts`, `io/storageManagement.test.ts` |
| Canvas, panels & charts | `canvas/interactionRouter.test.ts`, `canvas/ConnectSuggestPopup.test.tsx`, `canvas/LiveScene.test.tsx`, `canvas/layers/TrackLayer.test.tsx`, `panels/StatusBar.test.tsx`, `panels/AnalysisPanel.test.tsx`, `panels/analysis/AnalysisNavigation.test.tsx`, `panels/BoardPreparation.test.tsx`, `panels/analysis/screens/FragilityScreen.test.tsx`, `panels/analysis/screens/NowScreen.test.tsx`, `panels/analysis/screens/OutcomeScreen.test.tsx`, `panels/analysis/screens/CompareScreen.test.tsx`, `panels/analysis/screens/PlacementScreen.test.tsx`, `panels/analysis/DebriefRecord.test.tsx`, `panels/analysis/RunHistory.test.tsx`, `panels/timeline/RunTimeline.test.tsx`, `panels/settings/SystemsTab.test.tsx`, `panels/settings/PhysicsTab.test.tsx`, `panels/settings/CalibrateDialog.test.tsx`, `charts/BandChart.test.tsx`, `charts/SweepMap.test.tsx`, `charts/exportPng.test.ts` |

## Parity and test conventions

- **Discovery scope:** `npm test` discovers only `src/`. Never run bare `npx vitest run`
  when a sibling worktree exists inside the repository; always pass `--dir src`.
- **Node environment:** Vitest runs in Node without jsdom or testing-library. Keep engine,
  geometry, and store logic testable without a DOM. Component tests use
  `renderToStaticMarkup`; synchronize zustand's snapshot before each render with
  `Object.assign(useStore.getInitialState(), useStore.getState())`. Recharts sizes charts in
  an effect, so always verify chart/UI changes in a real browser.
- **Golden & parity fixtures:**
  - `src/playback/__fixtures__/detection-outside-rings.json` and
    `src/playback/__fixtures__/layered-acoustic-merops.json` pin fallback switches for
    truth-path regression; `playback/estimate.parity.test.ts` runs both with physics
    switches removed to pin seed-4821 trial and 200-replicate aleatory means.
  - `src/playback/__fixtures__/trialFixture.ts` (`mixedTrial`, `beamAndFormationTrial`)
    covers hard/soft/mixed/late kill clipping and exports.
  - `docs/field-te/evidence/onboarding-2026-09-04/firing-scenario.json` (typed firing
    fixture with routed KuRFS) and `docs/field-te/evidence/perf-2026-09-06/scenario.json`
    (54-entity performance board) are shared test fixtures.
- **Engine/store/playback refactors:** Require fixed-ID numerical parity
  (`playback/estimate.parity.test.ts`, `playback/sensitivity.parity.test.ts`) with fixed
  entity IDs, seed, and settings. Statistical checks must state an analytic expectation and
  assert within 3 standard errors.
- **Save-shape changes:** Build a scenario, read autosave JSON, strip new optional fields,
  reload, and verify zero `rangeboard.scenario.recovered.*` keys are created.
- **Scratch tests:** Any temporary Vitest check under `src/` must be deleted after
  verification.

## Browser and e2e checks

Playwright is a devDependency for scripted browser verification. Always use an isolated
browser context so local autosave is untouched, start Vite on an explicit available port
(`npm run dev -- --port <port> --strictPort`), and stop only servers you started.

- **Tracked e2e spec (`npm run test:e2e`):** `scripts/e2e/board-shell.e2e.mjs` loads
  `firing-scenario.json` via `parseAutosave` / `loadScenario`, verifying phase switching,
  selection routing, placement, Escape precedence, drawer width/overflow (280 px and
  560 px), run timeline dock/height persistence, status-bar ROE folding, header centering,
  and Outcome provenance/Export menu behavior. Pass `E2E_URL=http://localhost:<port>`
  against a running dev server (default `http://localhost:5377`).
- **Standard manual/scripted browser harness:** 1400 × 900 viewport with
  `rangeboard.rightpanel.width` initialized to `320` in the context init script. Capture
  all `pageerror` events (0 expected). Dev builds expose `window.__store` for driving real
  store actions (`startTrialRun`, `prepareTrial`, etc.); never inject fake worker success
  messages. Handle `window.confirm` before clicking dirty-run reset.
- **Coyote demo laydown note:** Under typed connections (`completeConnect`), Coyote
  requires a fire-control source (`KuRFS` or `TPQ-53`) in the kill chain; Giraffe 1X → FAAD
  C2 → Coyote evaluates to `no-fc-uplink`.
- **Evidence screenshots:** If adding PNG evidence, optimize losslessly with
  `oxipng -o 4 --strip safe`.

### Per-surface browser checklist

| Surface | Key checks (1265–1400 px, JIATF-401 laydown) |
| --- | --- |
| Prepare > Inputs | Five sections in order; 6 gate rows; Entities rail button opens Entities; gate labels stack cleanly at 280 px |
| Prepare > Fragility | Empty grid renders; sweep paints cell-by-cell; full sensitivity depth renders Sobol chart after Morris |
| Prepare > Placement | Objective + movable system run advances progress and updates best-so-far; Preview draws candidate; Apply installs `(placement N)` and clears result on next edit |
| Execute > Monitor & Timeline | Play at 30× updates funnel, track rows (chain pips, TTA), Systems list, and Run Timeline with no outcomes past observed horizon and 0 page errors |
| Analyze > Outcome | Completed run shows provenance, result bar, strips/sortable table, in-place records; CSV export disabled with reason until ensemble completes; Save run persists across reload |
| Analyze > Compare & Exports | Band chart + interval rows; Baseline pin/reload/clear; saved-run A/B picks and A − B table; JSON package export/import, CSV downloads, SQLite export, chart PNG export |
| Settings (Run, Systems, Physics) | Run defaults + reset; Systems overrides + Calibrate posterior (`rangeboard.overrides.v1` persists across reload and enters trial manifest); Physics fallbacks persist and appear in manifest |
| Status bar Validity & Prepare gestures | Validity button matches Validity line across Prepare, Execute, Analyze (pending vs completed); leaving Prepare cancels armed raid/path/CAP/connect/calibrate/placement while preserving Measure |
