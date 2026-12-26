# Desktop beta release and rollback checklist

**Hold for owner decision.** This is a rehearsal plan for combined local snapshot
`5d64c1dadb0c2c6148d8d19b3618cb243347d0f1` (`0.24.0-alpha.1`). No release,
deployment, live probe or production rollback was performed for this checklist.
Recheck these assumptions on the final integrated commit. All paths below refer
to that snapshot and can be inspected with `git show 5d64c1d:<path>`.

## Before proposing a release

- [ ] Record operator, UTC, candidate commit, package and Help versions, Pages run
  and currently served build. Resolve version or release-channel discrepancies.
  Check the actual workflow before merging. At this snapshot
  `.github/workflows/deploy.yml` publishes `dist` on a push to `main` or manual
  dispatch. Either can publish immediately. Obtain explicit owner authorization
  before any merge or deployment, including rollback.
- [ ] Retain the last known good complete artifact and a compatible worker-enabled
  recovery build. Record commit, artifact location, file checksums and the first line
  of each `dist/sw.js`. Verify recovery artifacts can actually be retrieved. The
  workflow rebuilds from source, so separately verify a rebuild before relying on it.
  Record a protected recovery branch, exact SHA and operator before approval.
  Rehearse its clean rebuild and all Pages gates locally. Confirm Pages permits
  that ref. The proposed recovery trigger is manual dispatch of deploy.yml on
  that verified branch after owner approval. Recheck the SHA before dispatch.
  Retain artifacts and manifests outside Pages. This workflow cannot directly
  publish a retained directory. If a gate fails, including timing, stop and
  diagnose before retrying. Escalate to the owner if the path is blocked.
  In a fresh clean checkout, record HEAD, clean status, Node and package version.
  After building that checkout, run `node scripts/sprint-a/artifact.mjs > candidate.json`.
  Keep that manifest outside the artifact in trusted storage. Verify the restored
  directory with `node scripts/sprint-a/artifact.mjs candidate.json` from the same
  source revision with its dependencies installed. Reject missing, changed or
  additional files, links, special files and stale worker output. Generation
  alone cannot prove source identity or freshness. Compare recovery rebuilds
  to an independently retained, reviewed manifest before relying on them.
- [ ] On the exact candidate, use Node from `.nvmrc` and the pinned Playwright
  browsers in disposable CI. Run `npm ci`, `npm run lint`, `npm run test:coverage`,
  `npm run build` and `npm run test:browser` in order. Record exit codes, warnings,
  skipped tests and startup measurements. Run `npm run test:compatibility` separately
  with Chromium, Firefox and WebKit in a VM with an isolated clipboard. Attach
  native zoom and assistive technology results and list untested combinations.
  Run `npm audit` and `npm audit --omit=dev` and review outstanding advisories.
  Against the isolated loopback dev URL run `node scripts/<name>.mjs <url>`
  for library-keyboard-check, accessibility-check and preview-accessibility-check.
- [ ] Rehearse the transition below with production builds. The dev server skips
  worker registration (`src/main.tsx`). Require a tested recovery path before go.
  Stop for failed checks, data corruption, unusable core controls, incorrect share
  or export output, broken startup, or a stuck update. Record lesser limitations
  and the owner's disposition before proceeding.

## Rehearse upgrade and recovery on loopback

1. Serve the previous full build on a fixed loopback origin. In a disposable profile,
   save a synthetic named palette and collection, add a tag and change a preference.
   Record expected values and export a backup. Keep a tab open. Retain a second,
   fresh profile for comparison.
2. Switch the entire served directory to the candidate at the same origin and scope.
   For an existing worker, request an update online with
   `const registration = await (await navigator.serviceWorker.ready).update()` in the test tab.
   For distinct worker versions, wait for `registration.waiting?.state === 'installed'`
   on the returned registration. Confirm the original tab still works and both
   shell caches coexist. A cache key alone can appear before installation completes.
   For a first install, navigate online to the candidate and wait for a controller.
3. Close all tabs in scope. Reopen offline in the same profile. Verify the workspace
   boots, the saved values match and only the expected `paletteport-shell-<version>`
   cache remains. Compare cached `index.html` and entry asset hashes with the target
   manifest. Check a synthetic share URL with locks. Reconnect and use Inter in
   preview before testing it offline. Preview fonts are cached on demand per build.
4. Create another saved palette on the candidate. Repeat steps 2–3 with the recovery
   build, verifying both records and the original collection, tag and preference.
   Also boot the recovery build online in a fresh profile. Stop if it cannot safely
   read candidate data. A static deployment cannot reverse local storage writes.
5. Require the recovery build to preserve #29's storage safeguards. In separate
   disposable profiles seed malformed tags, duplicate palette IDs and collection
   names, and unparseable JSON. Compare both raw lists before and after a save
   attempt and cancelled repair. Require byte-for-byte preservation and an
   explicit error on blocked writes. Verify raw backups before any deliberate reset.
6. In a separate throwaway fixture, withhold a required new hashed asset during
   installation. Verify a real 404 or 5xx for that request in the network log.
   A 200 HTML fallback invalidates this test. Confirm the previous worker still serves the old workspace,
   then restore the complete target, retry online and verify activation. Record
   failed requests, active and waiting states, cache names and elapsed times.

**First worker release risk.** The earlier observation in `reports/beta-release.md`
found HTML 404 at `/sw.js`. Recheck the actual preceding release. Restoring an
older site without a worker can strand returning users on the cached build.
If the previous artifact lacks a compatible worker, rehearse a separately reviewed
recovery build serving the known-good UI with a working worker at the same URL
and scope. Keep the release on hold until this path is demonstrated.

## After an authorized deployment or rollback

- [ ] Record the Pages run, deployed SHA and UTC. From a fresh client check
  `https://paletteport.app/`, the www redirect, `/sw.js`, hashed entry JS/CSS,
  fonts, favicon and social image. Require successful responses, correct types and
  matching artifact bytes. Record cache headers and ETags. Check canonical URL,
  Help version and the three descriptions against approved notes.
- [ ] Repeat with the retained synthetic profile on that origin. Observe normal
  online update discovery, close all app tabs after installation and reopen.
  Verify the target shell, retained library, keyboard operation, extraction from
  a test image, export and offline restart. A clean-profile pass alone misses
  returning users. Record stale responses separately from worker failures.
- [ ] If a stop condition occurs, freeze further changes, capture sanitized evidence
  and request the owner's rollback decision. Use only the rehearsed complete
  recovery build through the approved deployment path. Repeat both checks above.
  If recovery fails, keep the incident open and seek a reviewed forward fix.
  Preserve storage and worker evidence. Never require users to clear site data.

## Evidence boundary

`scripts/cache-check.mjs` changes a copied HTML title and regenerates the worker
twice. It checks offline activation, cache retirement and Inter preference retention.
It cannot prove compatibility across real releases, library migrations, interrupted
deployment, Pages propagation or recovery from a workerless predecessor. The
two-artifact drill, live verification and owner decision remain open.

| UTC / operator | from → to SHA / worker | environment / browser | check and evidence location | result / blocker | owner decision |
| --- | --- | --- | --- | --- | --- |
| pending | pending | isolated rehearsal | full artifact transition | unverified | pending |
| pending | pending | Pages | fresh and returning profiles | unverified | pending |
