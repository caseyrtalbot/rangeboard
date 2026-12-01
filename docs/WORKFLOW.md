# Working on RangeBoard

The user's request selects the work. Historical records and source compilations do not
authorize new work.

## A bounded change

1. Read [AGENTS.md](../AGENTS.md), inspect `git status` and the target code/tests, and use
   [PROJECT_GUIDE.md](PROJECT_GUIDE.md) to trace boundaries.
2. Define the outcome, owned files, verification plan, and stop condition. Preserve
   unrelated work.
3. Read both producers and consumers before editing. Preserve public contracts, save
   compatibility, and numerical parity unless explicitly changing them. A new engine model
   that would move a golden fixture is pinned on that fixture via its physics switch; never
   tune a model to a fixture.
4. Make the bounded change and run focused checks, then `npm run check` for the full local
   gate (plus `npm run check:bundle` after `npm run build` for entry/shared-module edits,
   `npm run check:silent`, and browser checks for UI edits; see
   [VERIFICATION.md](VERIFICATION.md)).
5. Update affected current docs, stamp fingerprints via `npm run docs:review`, inspect the
   final diff, and report results and limitations. Commit or push only when asked.

### CI and local gates

The [Quality workflow](../.github/workflows/quality.yml) runs `npm ci` and `npm run check`
on Node 22, followed by `npm run check:silent` on added lines, `npm run check:bundle`, and
`npm run test:e2e` against Vite on port 5377.

- **Bundle budget (`scripts/check-bundle.mjs`):** gzip-9 limits of 380,000 B (entry) and
  400,000 B (initial JS + CSS), with preloaded JS restricted to the rolldown and JSX
  runtime chunks.
- **Entry graph (`scripts/check-entry-graph.mjs`):** Runs inside `npm run check` and guards
  static value imports from `src/main.tsx` into `playback/`, `analysis/`, `engine/`,
  `charts/`, `panels/analysis/`, and generated data modules (`scripts/entry-graph.json`).
  Only rewrite with `--write` when explicitly approved and documented in the commit.
- **Test scope:** `npm test` discovers only `src/`. When a worktree exists inside the repo,
  always scope single-file runs with `npx vitest run --dir src <file>`.

## Documentation maintenance

Current documentation must describe current code. Fix or remove superseded guidance in the
same change; never retain competing active descriptions. Source and tests outrank prose.

| Kind | Location and maintenance |
| --- | --- |
| Agent entry points | Root `AGENTS.md` (max 80 lines, enforced by `docs:check`) and `CLAUDE.md` (redirect only). |
| Current references | Root `README.md`, `CONTEXT.md`, `docs/README.md`, `PROJECT_GUIDE.md`, `ENGINEERING_REFERENCE.md`, `VERIFICATION.md`, `WORKFLOW.md`, `design/DESIGN_SYSTEM.md`, and `HANDOFF.md`. Registered in [maintenance.json](maintenance.json). |
| Model evidence & fixtures | `docs/field-te/model-evidence/` dossiers and primary source captures / test fixtures in `docs/field-te/evidence/`. Preserve paths imported by tests and scripts. |
| Domain source material | `docs/inventory/`, `docs/threat/`, and `docs/te-compilation/`. Preserve provenance and distinguish source intent from current implementation. |
| Session handoff | `docs/HANDOFF.md` holds only open work (Tasking, Follow-ups, Landmines). Rewrite in place, never as a journal. Keep scratch logs and screenshots out of tracked docs. |

Every tracked Markdown file must have a direct link in [docs/README.md](README.md) (except
the index itself). Add a current reference only when no existing document owns the topic,
and register its inputs in `docs/maintenance.json`.

`npm run docs:check` enforces Markdown lint, relative links/fragments, placement/index
links, and source-review fingerprints. When a registered document or its inputs change,
read the changed inputs, update the document if needed, and record the review:

```sh
npm run docs:review -- docs/ENGINEERING_REFERENCE.md --note "What changed and was verified."
npm run docs:check
```

Never refresh fingerprints blindly to clear the gate. `npm run docs:fix` applies mechanical
Markdown formatting fixes; inspect diffs carefully on formulas, tables, and source text.

## Handoffs and orchestration

`docs/HANDOFF.md` uses three fixed sections: **Tasking**, **Follow-ups**, and
**Landmines**. Point to current source and docs rather than duplicating them. When placing
an active task in **Tasking**, include:

- Branch/base commit and relevant dirty paths.
- Requested outcome, owned files, and exclusions.
- Verified checks and open ambiguities (separating verified facts from assumptions).
- One next action, verification gate, and stop condition.

For parallel work, assign disjoint file ownership per lane and give shared types, stores,
schema generation, and integration to one integrator. Lanes using worktrees must scope
Vitest with `--dir src` and remove their worktree at merge. Remove scratch tests from
`src/` after verification.
