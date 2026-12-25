# PalettePort ship audit

Last reviewed: 2026-12-24
Original audit baseline: `5f77c12`
See [the local beta audit checklist](AUDIT_TODO.md) for current verification.

This is the durable release-readiness record for the desktop application. Update the status boxes as work lands so questions such as “what is left from the audit?” can be answered from the repository rather than chat history.

The constrained-device measurements, budgets, and optimization order are preserved in [`PERFORMANCE_AUDIT.md`](PERFORMANCE_AUDIT.md).
The active release gates are maintained in [`TODO.md`](TODO.md), with a filterable report view in [`RELEASE_ROADMAP.html`](RELEASE_ROADMAP.html).

## Current release assessment

The desktop product is in public alpha and its deployed core workflows function.
Alpha verification is complete. The landing page was removed. Competitive claims are tracked under B-11. Local beta fixes are recorded in the checklist above.

Mobile UI and responsive redesign are excluded from this audit and deferred until after the desktop release. This document intentionally does not track machine-local branch or stash locations.

## Desktop launch blockers

- [x] Fix the unreachable `shift+cmd/ctrl+e` image-export shortcut and add regression coverage for `useKeyboardShortcuts`.
- [x] Replace the placeholder `https://github.com/your-repo/issues` request link in `ExportDialog.tsx`.
- [x] Complete the core accessibility pass:
  - [x] Keep the closed docs overlay out of the tab order and accessibility tree; add appropriate modal semantics and focus behavior while open.
  - [x] Add accessible names to icon-only controls in the header, presets, palette actions, editing actions, and delete actions.
  - [x] Associate save/open and gradient labels with their controls.
  - [x] Add dialog descriptions where required by Radix.
  - [x] Give the custom gradient export overlay modal semantics, escape handling, focus containment, and focus restoration.
  - [x] Remove duplicate CVD SVG filter IDs.
- [x] Remove the five Google Fonts runtime requests from `PalettePreviewOverlay.tsx`. Official Latin variable WOFF2 files and their OFL licenses are now self-hosted under `public/fonts/preview`.
- [x] Either add and test an offline boot/cache strategy or replace the broad “works offline” claim with the narrower, verified “runs in your browser” / local-first language.
- [x] Add an actual MIT `LICENSE` file and reconcile package and in-app versions. The local candidate is `0.24.0-alpha.1`.
- [x] Triage and patch dependency findings. The 2026-09-12 recheck found 20
      findings (3 critical, 12 high, 4 moderate, and 1 low), including 6 high
      findings in `npm audit --omit=dev`. Vite was updated within major 7,
      Vitest and its UI/coverage packages within major 4, and vulnerable
      transitive packages were refreshed within their declared ranges. Both
      audit commands now report zero findings; no advisories are accepted or
      deferred.
- [x] Make deployment depend on build, zero-unexpected-warning lint, and tests. Pull requests run the same quality gate before merge.
- [x] Stabilize the production address at `https://paletteport.app/`; DNS, `CNAME`, root deployment, canonical/Open Graph metadata, direct/share routes, and `www` redirection are verified.

## Documentation and product-claim fixes

- [x] Correct the share-link example in `DocsOverlay.tsx`; implementation uses hyphen-separated colors, while the example uses commas.
- [ ] Recheck competitive claims before restoring the removed landing page (B-11).
- [x] Correct remaining user-visible capitalization that violates the lowercase UI convention.
- [x] Make the About-page feature-request and donation language point to real destinations or remove it.
- [x] Rewrite `TODO.md` as an active alpha/beta/v1 roadmap. Release work now has stable task IDs and acceptance criteria; speculative product work is explicitly deferred. `RELEASE_ROADMAP.html` presents the same release gates and audit findings as a read-only engineering report.

## Tests and release hardening

- [x] Convert TODO tests for already-shipped collections, visualization, and session-history features into real tests. Only the four deferred gradient-type stubs are genuinely future work.
  - Progress: color harmony and image extraction now have active regression coverage; the 38 stale TODO cases now have active replacements.
- [ ] Add remaining coverage for color editing, preset control, swap mode, and other zero/low-coverage hooks.
  - Keyboard shortcuts, storage/migrations, collection persistence, image extraction/export, theme, dialog, CVD, and core palette state have direct coverage.
- [x] Raise overall helper and hook line coverage above 85%. Individual gaps remain in the testing backlog.
- [x] Add a desktop error boundary so a component failure cannot blank the entire application.
- [x] Lazy-load the remaining optional surfaces, especially gradient preview/export, image export, extraction, and save/open. Documentation and preview/Recharts are already split; the December local build is about 172 KB gzip.
- [x] Meet the constrained-device budgets in `PERFORMANCE_AUDIT.md`: ≤175 KB gzip initial JavaScript, ≤275 KB initial transfer, <2.5 s slow-4G LCP, <0.05 CLS, and a working offline reload.
- [x] Respect `prefers-reduced-motion` across Framer Motion and CSS transitions.
- [x] Move image sampling and k-means clustering off the main thread; the 6× CPU trace contained a 170 ms extraction task.
- [x] Pin Node 24.24.0 for local and CI runs.

## Verified working at audit time

- [x] `npm run build` passed.
- [x] `npm test` passed on 2026-09-13 with 506 active tests; 4 deferred future tests and 38 stale TODO cases remained.
- [x] `npm run test:coverage` passed at 87.31% statements, 81.23% branches, 85.85% functions, and 88.17% lines.
- [x] `npm run lint` exited successfully with only the accepted `CircleWipeOverlay.tsx` exception.
- [x] Add, lock, reroll, relationship, history, save, open, and restore workflows worked in a clean browser session.
- [x] Palette export, image-export configuration, gradient editing, and gradient-export surfaces rendered and operated.
- [x] Helium Chromium smoke test confirmed that native `shift+command+e` opens image export after adding a color.
- [x] Helium performance audit recorded cold-load, low-power, poor-network, code-coverage, layout-shift, interaction, extraction, and offline evidence.
- [x] The landing page rendered without desktop horizontal overflow and its CTAs worked.
- [x] The live GitHub Pages root, landing page, and static OG image returned successfully; recent deployment runs were green.
- [x] Current competitor research, first-party source links, publish-safe claims, and replacement comparison copy are preserved in `COMPETITOR_RESEARCH.md`.

## Explicitly deferred until after desktop v1

- Mobile UI and responsive redesign.
- Dynamic per-palette OG-image generation.
- IndexedDB migration unless real storage pressure is demonstrated.
- Community accounts/backend features.
- Radial/conic gradients and additional specialist export formats.

## Recommended release order

1. Run the remaining compatibility and zoom matrix.
2. Review alpha feedback and recheck external claims before reusing them.
3. Finalize v1 metadata and complete the release matrix.
