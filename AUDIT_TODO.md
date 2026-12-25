# Beta audit fixes

Scope from [the December audit](reports/2026-12-24-beta-audit.md). Exclude the five proposed product features, including PWA installation.

- [x] Reconcile local roadmap and upstream alpha changes on a separate branch.
- [ ] Patch vulnerable dependencies, audit full and production trees, align Node locally and in CI.
- [ ] Surface failed saves, retain drafts, allow retry, check all library mutations.
- [ ] Keep workspace usable with blocked or full storage, including preferences and previews.
- [ ] Stabilize animation regression tests under load without relaxing global timeouts.
- [ ] Replace 38 stale tests with meaningful coverage, retain four future gradient cases.
- [ ] Split startup code to meet 175 kB gzip JS and 275 kB initial transfer.
- [ ] Add accessible loading state and fix startup layout shifts.
- [ ] Move extraction to a worker with progress, cancellation and recovery.
- [ ] Implement offline startup, cache upgrades and offline navigation checks.
- [ ] Enforce startup and offline budgets in CI.
- [ ] Verify clean install, build, lint, tests, coverage, isolated browser smoke and performance.
- [ ] Obtain independent Astra medium and Opus medium reviews of all fixes, resolve findings and verify again.
