# Desktop beta decision record

**Hold release.** The automated sample passed. The owner still needs real
assistive technology observations, human feedback, a decision on the pricing
artwork and release identity, and a rehearsed recovery build. See the
[zoom report](zoom.md), [feedback and unpublished notes](feedback.md) and
[rollback checklist](rollback.md). No deployment or outreach took place.

## Evidence from 2026-12-25

The input was a clean Git archive of local integration snapshot
`5d64c1dadb0c2c6148d8d19b3618cb243347d0f1`, package `0.24.0-alpha.1`,
with Node 24.24.0. This tooling PR contains no integration commits. The snapshot
may be unavailable in another clone. For release evidence, substitute the
published integrated SHA throughout and rerun. The PR base alone does not
contain all the scenarios or scripts exercised here.

| Local check | Result |
| --- | --- |
| npm ci, build and postbuild | Passed. Vite warned about the chunk size above 500 kB. |
| npm run lint | Passed with the existing CircleWipeOverlay dependency warning. |
| npm test -- --maxWorkers=2 | 636 passed, four TODOs, one skipped file. |
| npm run test:browser | Passed startup budgets, storage, retry, image extraction, offline restart, fonts and synthetic worker update and rollback. |
| Dev server keyboard checks | accessibility-check, preview-accessibility-check and library-keyboard-check exited 0 in isolated Chromium. |
| Native Chromium zoom | Four settings passed from 100% to 200%. Spoken output remains unverified. |
| Release copy | Source metadata, cap guards, social URLs and reviewed artwork blob matched. |
| Artifact | 45 files, worker version `fc3827694bfd2b17a8db`. Manifest comparison and negative fixtures passed. |

Startup medians in ms across three runs per scenario, using the production
browser suite's default thresholds and five-color share URL.

| Scenario | Largest contentful paint | Blocking time |
| --- | ---: | ---: |
| First visit, blank | 1652 | 51 |
| First visit, share | 1636 | 40 |
| Returning, blank | 532 | 0 |
| Returning, share | 536 | 16 |

## Repeat the artifact check

Copy this PR's `scripts/sprint-a` directory into the disposable candidate
checkout if needed. From its root after a clean install and production build,
run the following. Keep the manifest outside the served directory.

```sh
node --test scripts/sprint-a/check-artifact.mjs
node scripts/sprint-a/artifact.mjs > candidate.json
node scripts/sprint-a/artifact.mjs candidate.json
```

The last command demonstrates a round trip. For a recovery rehearsal, supply
the original trusted manifest from the retained build instead. The fixture
checks rejection of added files, links, missing social artwork, a broken entry
reference and a stale worker. The verifier regenerates the worker in a temporary
copy and compares every file digest against the supplied manifest. Only use
trusted candidate sources because the verifier executes the build generator.
Neither the hashes nor the synthetic rollback prove that a deployed recovery
build will retain data. Record separate results for the two-build drill.
