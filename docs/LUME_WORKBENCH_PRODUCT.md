# Product

## Platform

Tauri 2 desktop application with local web assets, Rust services and no server component.

## Stack

Vite, React, TypeScript, Tailwind CSS, Lucide React and pnpm build the interface. Tauri 2 provides the native shell and versioned IPC. Rust `dfir-app` provides headless services and `dfir-engine` performs bounded analysis in a separate process. Vitest, Playwright and `@axe-core/playwright` cover the frontend. Rust tests cover the adapter and services.

## Users

The primary user is the operator of Lume, a personal local DFIR product, examining evidence and constructing a defensible incident narrative. The work involves repeated scanning of technical events, comparison of timestamps and sources, review of detection candidates and preservation of provenance. Long sessions and dense data are explicit operating conditions.

## Product Purpose

Lume preserves local evidence, parses supported artifacts into a queryable timeline, produces detection candidates for analyst review and keeps incident analysis, response planning and signed deliverables connected to their sources. Success means the analyst can move from source to event to decision without losing state, context or the distinction between observation and inference.

## Positioning

Lume is local-first and makes chain of custody, explicit analytical state and analyst confirmation part of the working interface. Automatic rules create candidates, not confirmed findings. A timeline row remains connected to its evidence, parser provenance and related analytical decisions.

## Operating Context

The Rust services support incident selection, EVTX and bounded JSONL import, complementary YARA scanning, timeline filtering and inspection, candidate confirmation or rejection, ATT&CK and NIST review, findings, source gaps, response planning, recommendations, deliverables, export and audit verification.

The Tauri interface currently connects evidence listing, import, EVTX or JSONL analysis and paginated timeline filtering to those real services. Other interface views remain DEMO until their commands and evidence are implemented. Browser-only execution is always DEMO. Simulated IPC, headless E2E and native smoke are separate evidence layers.

Velociraptor, Timesketch and Autopsy are craft references for dense investigation workflows, not products to clone and not evidence of Lume interoperability.

## Capabilities and Constraints

- Synthetic content is visibly labeled DEMO and is not presented as an investigation.
- Real import and analysis run only in the configured Tauri shell with absolute service paths and an explicit data root.
- Browser-local state contains preferences and session identifiers, not evidence content or custody records.
- Current production truth remains in `docs/PROJECT_SPEC_v6_5_1.md`, `docs/DEMO.md`, `docs/DETECTION_RULES.md` and `docs/NATIVE_UI_ARCHITECTURE.md`.
- Every visible control must perform a real local action or be omitted. Future behavior must be labeled as a proposal, not presented as shipped production capability.
- Empty, loading, filtered-empty and error states must be inspectable. Themes, densities, keyboard operation, reduced motion and responsive layouts are in scope.
- No real case data, secrets, external telemetry or remote runtime dependency is introduced by the interface.

## Brand Commitments

The product name is Lume. The operator requires zero fluff, controlled density, scan-readable hierarchy, rigorous color semantics, fixed layout zones, explicit state and traceability, a coherent panel architecture, technical typography, useful bookmarks and calm transitions. The interface must not rely on decorative animation, ornamental shadows or generic dashboard filler.

The route spine and chronological hierarchy preserve the validated visual identity in Tauri. Egui is historical and receives no further visual or runtime development.

## Evidence on Hand

- `docs/DEMO.md`: documented synthetic BEC scenario, DEMO labeling and the boundary between real parser behavior and synthetic incident content.
- `docs/DETECTION_RULES.md`: actual rule identifiers, ATT&CK suggestions, severity and confidence limits and the requirement for analyst confirmation.
- `docs/NATIVE_UI_ARCHITECTURE.md`: current process boundaries, destinations and behavior.
- `docs/LUME_WORKBENCH_DESIGN.md`: visual direction, tokens, dials and design reasons.
- `docs/evidence/2026-11-28-workbench-native-v6.md`: historical native vertical slice results and limitations.
- No customer claims, benchmarks, testimonials, production performance numbers or incident evidence may be invented.

## Product Principles

1. Show the working state and source before decoration or commentary.
2. Optimize repeated scanning and comparison, not first-impression spectacle.
3. Keep observation, candidate, confirmed decision and limitation visibly distinct.
4. Preserve context across navigation, filtering, density and panel changes.
5. Make every control, number and status explain what it means and what can be done next.

## Accessibility and Inclusion

The operator explicitly requires Playwright with axe-core. The interface must provide visible focus, native semantics, keyboard-operable controls, Escape-dismissable dialogs, reduced-motion behavior, responsive reflow without page-level horizontal overflow and WCAG AA text contrast in shipped themes. Automated results support, but do not replace, human aesthetic and assistive-technology acceptance.

## Scope Authority

ADR-0035 authorizes the consolidated Tauri implementation and removes the former prototype restrictions. Product and visual facts remain grounded in the cited repository sources. New destinations, real claims and expanded integrations require implementation and evidence rather than design text alone.
