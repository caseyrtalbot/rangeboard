# RangeBoard documentation

Source and tests decide current behavior. Current references stay synchronized with the
codebase via [maintenance.json](maintenance.json) (`npm run docs:check`). Domain truth
material and model evidence dossiers preserve source provenance and capture context; they
are not active tasking. Completed plans and build-gate archives remain in Git history.

## Current references

| Document | Purpose |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | Concise shared agent instructions (80-line ceiling) |
| [CLAUDE.md](../CLAUDE.md) | Claude entry point redirecting to `AGENTS.md` |
| [README.md](../README.md) | Project overview and local setup |
| [CONTEXT.md](../CONTEXT.md) | Run timeline vocabulary (rows, marks, spans, sides, tracks) |
| [PROJECT_GUIDE.md](PROJECT_GUIDE.md) | Feature map, execution/persistence flow, and refactor boundaries |
| [ENGINEERING_REFERENCE.md](ENGINEERING_REFERENCE.md) | Hard invariants, architecture map, equations, UI contracts, and standards |
| [VERIFICATION.md](VERIFICATION.md) | Gate commands, subsystem test map, parity rules, and browser checks |
| [WORKFLOW.md](WORKFLOW.md) | Bounded change workflow, documentation maintenance, and handoff rules |
| [DESIGN_SYSTEM.md](design/DESIGN_SYSTEM.md) | Visual rules, design tokens, typography, and shared UI components |
| [HANDOFF.md](HANDOFF.md) | Open work only: current tasking, verified follow-ups, and landmines |

## Model evidence dossiers

Dated baseline dossiers (`2026-09-05`) documenting model equations, assumptions, and
primary publisher source captures (`field-te/evidence/model-evidence-2026-09-05/`). Shared
JSON scenario fixtures imported by automated tests also live under
[field-te/evidence](field-te/evidence/).

- [RangeBoard model evidence baseline](field-te/model-evidence/README.md)
- [Effect and EW dossier](field-te/model-evidence/effect-ew.md)
- [Environment dossier](field-te/model-evidence/environment.md)
- [EO/IR, acoustic and passive RF dossier](field-te/model-evidence/eoir-acoustic-rf.md)
- [Geometry and time dossier](field-te/model-evidence/geometry-time.md)
- [Motion and effect timing dossier](field-te/model-evidence/motion-effect-timing.md)
- [Radar dossier](field-te/model-evidence/radar.md)
- [Source and description reconciliation](field-te/model-evidence/reconciliation-findings.md)
- [Primary source register](field-te/model-evidence/sources.md)
- [Track, C2 and doctrine dossier](field-te/model-evidence/track-c2-doctrine.md)
- [Uncertainty coverage crosswalk](field-te/model-evidence/uncertainty-crosswalk.md)

## Domain truth and source material

Original research and domain reference compilations preserved for provenance and future
greenfield T&E Operations design. Source titles, thresholds, citations, and unknowns retain
their original meaning; current code and tests determine what is implemented today.

### Inventory provenance

- [C-UAS inventory evidence](inventory/README.md)
- [Inventory provenance](inventory/provenance.md)
- [Inventory change log, August 2026](inventory/changelog.md)
- [Doctrine terminology audit](inventory/doctrine.md)
- [Research gaps](inventory/gaps.md)

### Threat research

- [Public-Source UAS / UCAS Threat Study for Counter-UAS Test and Evaluation](threat/UAS_CUAS_Threat_Study_Public_Source_2026-08-22.md)

### T&E domain compilation

- [01 — Roles, Authority, Records & Configuration Control + Engagement Qualification](te-compilation/01-roles-qualification.md)
- [02 — Evidence Planning, Measures & Test Design](te-compilation/02-evidence-measures-design.md)
- [03 — Technical Integration, Range Planning & Readiness](te-compilation/03-integration-readiness.md)
- [04 — Test Cards & Controlled Test Execution](te-compilation/04-test-cards-execution.md)
- [05 — Data Validation, Analysis & Adaptive Replanning](te-compilation/05-validation-analysis.md)
- [06 — Decision Evidence, Closeout, Regression & Reuse](te-compilation/06-decision-closeout.md)
- [07 — Field Templates, Forms & Checklists](te-compilation/07-templates-forms-checklists.md)
- [08 — OPFOR & Threat Representation + C-UAS Doctrine-to-Test Application](te-compilation/08-threat-doctrine.md)
- [09 — C-UAS Measure Dictionary & Quantitative Test Design](te-compilation/09-measures-quantdesign.md)
- [10 — Quantitative Guide: Data, Calculations & Experiments](te-compilation/10-quant-guide.md)
- [11 — Instrumentation & Ground Truth + Worked C-UAS Test Cards](te-compilation/11-instrumentation-worked-cards.md)
- [12 — JIATF-401 Reference Customer & Case Study](te-compilation/12-jiatf401.md)
- [13 — Field Guide & Questions to Master](te-compilation/13-field-guide-questions.md)
- [MASTER-CALCULATIONS — Unified Calculation Catalog](te-compilation/MASTER-CALCULATIONS.md)
- [MASTER-DATAMODEL — T&E Domain Data Model Reference](te-compilation/MASTER-DATAMODEL.md)
- [MASTER-FORMS — Checklists, Templates, Print Artifacts & Deliverables](te-compilation/MASTER-FORMS.md)
- [MASTER-SEEDDATA — T&E Domain Seed Data Reference](te-compilation/MASTER-SEEDDATA.md)
