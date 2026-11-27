# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Confirmed by the operator for this isolated reference: Vite, React, TypeScript, Tailwind CSS, Lucide React and pnpm. Playwright and `@axe-core/playwright` run against Chromium. Tauri 2 is the confirmed destination after the operator reviews this mockup. No Tauri shell, production Rust change or Egui edit belongs to this run.

## Users

The primary user is the operator of Lume, a personal local DFIR product, examining evidence and constructing a defensible incident narrative. The work involves repeated scanning of technical events, comparison of timestamps and sources, review of detection candidates and preservation of provenance. Long sessions and dense data are explicit operating conditions.

## Product Purpose

Lume preserves local evidence, parses supported artifacts into a queryable timeline, produces detection candidates for analyst review and keeps incident analysis, response planning and signed deliverables connected to their sources. Success means the analyst can move from source to event to decision without losing state, context or the distinction between observation and inference.

## Positioning

Lume is local-first and makes chain of custody, explicit analytical state and analyst confirmation part of the working interface. Automatic rules create candidates, not confirmed findings. A timeline row remains connected to its evidence, parser provenance and related analytical decisions.

## Operating Context

Current product workflows include incident selection, EVTX and bounded JSONL import, complementary YARA scanning of original bytes, timeline filtering and inspection, candidate confirmation or rejection, ATT&CK and NIST review, findings, source gaps, response planning, recommendations, deliverables, export and audit verification. The interface must remain useful for future aggregate timelines and machine-readable filtered exports, which are roadmap recommendations rather than implemented production scope.

The reference must be navigable with the current synthetic demonstration material only. Velociraptor, Timesketch and Autopsy are craft references for dense investigation workflows, not products to clone and not evidence of Lume interoperability.

## Capabilities and Constraints

- All content in this mockup is synthetic or derived from the documented synthetic BEC scenario. It is not an investigation and must be visibly labeled as demonstration data.
- There is no backend, network analysis, real evidence ingestion or production persistence in this mockup. Browser-local state is demonstration state, not custody storage.
- Current production truth remains in `docs/PROJECT_SPEC_v6_5_1.md`, `docs/DEMO.md`, `docs/DETECTION_RULES.md` and `docs/NATIVE_UI_ARCHITECTURE.md`.
- Every visible control must perform a real local action or be omitted. Future behavior must be labeled as a proposal, not presented as shipped production capability.
- Empty, loading, filtered-empty and error states must be inspectable. Light and dark themes, compact and comfortable densities, keyboard operation, reduced motion and responsive layouts are in scope.
- No real case data, secrets, external telemetry, npm, Tauri migration or production UI rewrite is authorized for this overnight task.

## Brand Commitments

The product name is Lume. The operator requires zero fluff, controlled density, scan-readable hierarchy, rigorous color semantics, fixed layout zones, explicit state and traceability, a coherent panel architecture, technical typography, useful bookmarks and calm transitions. The interface must not rely on decorative animation, ornamental shadows or generic dashboard filler.

The Egui visual implementation is an anti-reference for this redesign. Its product behavior and constraints remain source material. The future direction is Tauri after review, not continued visual iteration in Egui.

## Evidence on Hand

- `docs/DEMO.md`: documented synthetic BEC scenario, DEMO labeling and the boundary between real parser behavior and synthetic incident content.
- `docs/DETECTION_RULES.md`: actual rule identifiers, ATT&CK suggestions, severity/confidence limits and the requirement for analyst confirmation.
- `docs/NATIVE_UI_ARCHITECTURE.md`: current product destinations and behavior.
- `docs/research/PROFESSIONAL_WORKFLOW_REVIEW.md`: public-tool workflow comparison and interoperability limits.
- The mockup has no real customer claims, benchmarks, testimonials, production performance numbers or incident evidence. These must not be invented.

## Product Principles

1. Show the working state and source before decoration or commentary.
2. Optimize repeated scanning and comparison, not first-impression spectacle.
3. Keep observation, candidate, confirmed decision and limitation visibly distinct.
4. Preserve context across navigation, filtering, density and panel changes.
5. Make every control, number and status explain what it means and what can be done next.

## Accessibility & Inclusion

The operator explicitly requires Playwright with axe-core. The reference must provide visible focus, native semantics, keyboard-operable controls, Escape-dismissable dialogs, reduced-motion behavior, responsive reflow without page-level horizontal overflow and WCAG AA text contrast in both shipped themes. Automated results support, but do not replace, human aesthetic and assistive-technology acceptance.

## Autonomous Substitution

The operator explicitly instructed the coordinator to proceed overnight without waiting for answers. Product facts above come from that brief and the cited repository sources. Visual candidates and the surface contract are therefore coordinator proposals for later review, not silently confirmed user preferences. No standing Impeccable build-path preference is recorded; this Operate surface uses code-first for this session only.
