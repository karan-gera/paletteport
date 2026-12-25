# Beta audit fixes

Scope from [the December audit](reports/2026-12-24-beta-audit.md). Exclude the five proposed product features, including PWA installation.

- [x] Reconcile local roadmap and upstream alpha changes on a separate branch.
- [x] Patch vulnerable dependencies, audit full and production trees, align Node locally and in CI.
- [x] Surface failed saves, retain drafts, allow retry, check all library mutations.
- [x] Keep workspace usable with blocked or full storage, including preferences and previews.
- [x] Stabilize animation regression tests under load without relaxing global timeouts.
- [x] Replace 38 stale tests with meaningful coverage, retain four future gradient cases.
- [x] Split startup code to meet 175 kB gzip JS and 275 kB initial transfer.
- [x] Add accessible loading state and fix startup layout shifts.
- [x] Move extraction to a worker with progress, cancellation and recovery.
- [x] Implement offline startup, cache upgrades and offline navigation checks.
- [x] Enforce startup and offline budgets in CI.
- [x] Verify clean install, build, lint, tests, coverage, isolated browser smoke and performance.
- [x] Obtain independent Astra medium and Opus medium reviews of all fixes, resolve findings and verify again.

## Verification · 2026-12-24

- Clean install with Node 24.24.0. Full and production npm audits both returned zero findings.
- Build, lint, tests and coverage passed. The existing CircleWipeOverlay effect warning and Vite chunk-size advisory remain. 580 active cases passed, four future gradient cases remain. Line coverage reached 91.16% across the configured scope.
- Isolated development smoke covered shared colors, contrast, save, open, gradient, invalid image recovery and extraction.
- Production Chromium passed on blank and populated routes. The five-color link used 171,718 bytes of gzip JavaScript and 265,620 bytes of initial page transfer. Three runs yielded median LCP 1.772 s, CLS 0 and blocking time 185 ms. Background cache installation is excluded from initial page resources.
- Quota, collection-only failure, blocked local and session storage, chunk retry, cancellation, replacement, worker failure, large raster and SVG extraction, warm offline reload and offline browser restart all passed. A separate update simulation verified waiting and old-cache cleanup.
- Independent Astra and Opus reviews at medium effort covered the full implementation. Follow-up checks cleared the review fixes through e6c59a9 and both signed off on SVG restoration in 1d5d3b4.
- Verification is local. Hosted runner timing, deployment and the broader beta compatibility matrix remain unverified.
