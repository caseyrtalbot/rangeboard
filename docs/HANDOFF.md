# RangeBoard handoff

RangeBoard is a local-first C-UAS test-plan sizing app. Its physical and statistical models
are surrogates built from public vendor data and open literature. It controls no hardware
and produces no targeting data.

This file holds only open work: the current task, verified follow-ups, and non-obvious
landmines. Rewrite it in place, never as a journal. Completed work lives in Git history.
This file does not authorize a commit, push, or merge.

## Tasking

None selected. `main` holds all completed work. No plan file is open (the former
code-quality follow-up queue was retired; T&E Ops will be greenfield). Start work only when
the user asks.

## Follow-ups

Candidates only — never treat an item here as active tasking without user confirmation.

- **Bundle budget & preload split (verified on `main`):** `npm run check:bundle` currently
  fails (`initialBytes: 402,975 B > 400,000 B` gzip-9) because 7 non-frozen JS chunks
  (`store-*.js`, `horizon-*.js`, `seriesData-*.js`, `storageKeys-*.js`, `timeAxis-*.js`,
  `ringLabels-*.js`, `kit-*.js`) are preloaded from `index.html`. Diagnose the static
  import edge(s) splitting `store` out of the entry chunk and restore a passing
  `check:bundle` gate.
- **Orphaned legacy test-card store actions:** `addCard`, `addCardFromSelection`,
  `newCardVersion`, `updateCard`, `deleteCard`, `toggleCardEntity`, `addRun`, and
  `updateRun` in `src/state/store.ts`, `bumpCardVersion` in `src/state/labels.ts`, and
  `src/model/seedCards.ts` have zero UI callers. Removing them is safe if
  `Scenario.testCards`, `TestCard`, `RunLogEntry`, runtime schema validation, the
  `deleteSelection` cascade, and the `analysisBasis.ts` exclusion stay intact for saved
  scenarios.
- **Unused `ThreatPicture` component:** `src/panels/analysis/ThreatPicture.tsx` has no
  production importer (only `threatReadout.test.ts` renders it).
- **Shared popover hook across lazy analysis modules:** `RunHistory.tsx` and
  `DebriefRecord.tsx` keep local copies of popover dismissal because a static import of
  `src/ui/usePopover.ts` from a lazy analysis chunk splits `store` into a preloaded chunk.
- **Pinned ring readout Escape precedence:** The HUD ring pin is local state in
  `HudLayer.tsx`, invisible to `interactionRouter.ts`, so Escape clears both the pin and
  board selection.
- **Connect popup "Connect all" undo granularity:** Calls `completeConnect` per link (one
  undo step per link).
- **Engine hot-path optimization:** `shnidmanPdFromSnr` (`src/playback/radarDwell.ts`)
  bisects per uncached SNR; any table/closed-form speedup is bounded by fixed-ID parity.
- **Board symbology primer:** The symbology set in `src/panels/Glyph.tsx` and
  `src/canvas/layers/symbols.tsx` is suggested, not approved. Remaining gaps include
  rounds-remaining readout (`TrackTimeline.effectors` not passed to `EntityLayer`) and
  measuring track data blocks without status words (`×N HK`).

## Landmines

Non-obvious traps that break tests, gates, or invariants. Core architecture and equations
live in [ENGINEERING_REFERENCE.md](ENGINEERING_REFERENCE.md).

### Bundle, imports, and entry graph

- `npm run check:entry-graph` fails when any new npm package or module under a guarded
  prefix (`src/playback/`, `src/analysis/`, `src/engine/`, `src/charts/`,
  `src/panels/analysis/`, generated data, `seedSystems.ts`, `integrationData.ts`,
  `io/runtimeSchema.ts`) reaches `src/main.tsx` statically, or when a frozen module leaves.
  Never run `node scripts/check-entry-graph.mjs --write` without user approval.
- `npm run check` does not run `check:bundle`; run `npm run build && npm run check:bundle`
  after changes affecting entry or shared chunks.
- Importing `useStore` in `src/ui/kit.tsx`, importing `TimelineBar.tsx` from
  `RunControl.tsx`, importing `deadTimes.ts` directly in `liveStats.ts` (use the
  `threatAggregation.ts` re-export), or importing `usePopover.ts` statically from lazy
  analysis chunks splits `store` into a preloaded chunk.
- `sql.js` must stay behind dynamic `import()` with its wasm URL.
- No module under `src/playback/` or `src/engine/` may import `src/analysis/threatAggregation`
  or any React/Konva/DOM/store module.

### Physics, parity, and trial identity

- Do not alter fixed-ID parity pins in `src/playback/estimate.parity.test.ts` or
  `src/playback/sensitivity.parity.test.ts`, or Coyote engagement parameters
  (`lethalRadiusM`, `guidanceNoiseM`, `engageTimeS`), without explicit authorization.
- `shot.ts` calls `predictionSigmaAtS(est, est.state.tS + flightS)` without `engageTimeS`
  (guarded by `kinetic.horizon.test.ts`).
- `deadTimeOf` (`src/playback/deadTimes.ts`) caches latches in a `WeakMap` keyed on the
  report object; never mutate a report's `events` or `threats` after reading.
- `clipAtKill` (`killClip.ts`) clips only hard kills (`hardKillTimeOf`); mission-killed
  airframes keep their track picture. `TRIAL_ENGINE_REVISION` (`rangeboard-trial-r4-v3`)
  gates stored trial manifests.
- Never restore deleted `src/analysis/series.ts`, `withBands`, or `TRACK_LADDER_STYLE`.

### Tests, generated files, and gates

- Always run Vitest through `npm test` or `npx vitest run --dir src` so worktrees or
  ignored copies are never discovered.
- `newId()` embeds `Date.now()`; seed-dependent Monte Carlo tests must use fixed entity IDs.
- Prettier wrapping JSX button labels can break `renderToStaticMarkup` tests that compare
  `props.children` strings. Keep short button labels on one line.
- Never hand-edit `*.generated.ts` or `src/io/runtimeSchema.ts`; regenerate with
  `npm run library:build`, `npm run priors:build`, or `npm run schema:generate`.
- Every silent-gate rule under `scripts/silent/rules/` has a `-tsx` twin that must stay
  identical except `id` and `language`. The weasel-word regex lives in three places:
  `weasel-word.yml`, `weasel-word-tsx.yml`, and `WEASEL_WORD` in `scripts/check-silent.mjs`.

### Persistence, DOM contracts, and UI subtleties

- Keep all storage keys in `src/io/storageKeys.ts` immutable (`effectorDoctrinal` = MRIR,
  `effectorMaxRange` = MIR, `ENGSTRIP_OPEN_KEY` = run timeline open flag).
  `storageManagement.ts` derives live keys from every non-prefix export of `storageKeys.ts`.
- Keep `Scenario.testCards`, `TestCard`, `RunLogEntry`, `validateScenario.ts`, the
  `deleteSelection` cascade, and `analysisBasis.ts` exclusion intact while saved scenarios
  carry `testCards`; removing the key alters basis signatures of existing saves.
- E2E tests and panel/rail navigation target exact DOM IDs/classes: `#prepare-run`,
  `#prepare-environment`, `#prepare-doctrine`, `#prepare-requirements`,
  `#prepare-entities`, `#validity-line`, `#insp-tab-analysis`, `#insp-tabpanel`,
  `#drawer-toggle`, `.right-resizer`, `#run-timeline-toggle`, `#run-timeline`,
  `.runtl-dock`, `#view-menu-layers`, `#frame-add`, `.board-app[data-board-phase]`.
- `Field` (`src/ui/kit.tsx`) renders a `<label>` when both `help` and `error` are
  undefined, which forwards label clicks to child `<button>` elements. Wrap segmented
  controls and switches in `div.field`, and pass `error=""` while valid so controls do not
  remount on validity transitions.
- Turn Run Timeline Follow off via `setRunTimelineViewport(shownViewport(...), false)`;
  calling `setRunTimelineFollow(false)` alone snaps back to the stale stored viewport start.
- Keep `usePlaybackLoop` mounted in `App.tsx` (not inside `TimelineBar`), so the clock runs
  in every phase even when the transport is hidden in Prepare.
- A throw inside react-konva never reaches `ErrorBoundary.tsx`; every canvas layer must
  stay inside `SceneErrorBoundary`.
