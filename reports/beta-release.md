# Release evidence · B-11 and V-04 · 2026-12-25

## Candidate notes (unpublished)

Source version `0.24.0-alpha.1` on the audit base. Desktop workspace. Generate up to
10 colors, extract colors from images in the browser, check contrast and export without
an account. No comparison page ships. The [dated competitor review](../COMPETITOR_RESEARCH.md)
records plan details and unresolved questions.

- Saves and preferences depend on local browser storage for this site and profile.
  There is no account sync. Clearing site data can erase them. Export backups before
  switching profiles or clearing data. Share URLs contain colors and optionally lock
  states. Anyone with the link can see them and online requests may expose query
  strings to browser history and host logs.
- Open online first. After the service worker finishes installation the workspace can
  reopen offline in that profile. Storage restrictions or eviction can prevent this.
  Preview fonts download on demand. Use the desired font online after setup and again
  after updates to make it available offline. A missing face can fall back to system fonts.
- Let an update finish online, close all app tabs, then reopen. A rollback to a previous
  worker-enabled build follows the same process. Restoring files from a version without
  a worker is untested and could leave an earlier worker controlling visits.

## Public site observed separately

The live [Help bundle](https://paletteport.app/assets/DocsOverlay-Dr9asXPq.js) identified
`0.23.0-alpha.1`. Public metadata still used unlimited language. These GET observations
at [the production origin](https://paletteport.app/) describe the deployed alpha only.
Hashed URLs may disappear after deployment.

| Path | HTTP | Cache-Control | ETag |
| --- | --- | --- | --- |
| / and /?colors=336699-ff0000&locked=1-0 | 200 | max-age=600 | "6ac3e965-b93" |
| /assets/index-Dd-YYrvB.js | 200 | max-age=600 | "6ac3e965-cb56b" |
| /assets/index-CBShyIwj.css | 200 | max-age=600 | "6ac3e965-17a05" |
| /fonts/fragment-mono-v6-latin-regular.woff2 | 200 | max-age=600 | "6ac3e965-6288" |
| /sw.js | 404 HTML | absent | "6b19ba64-24a3" |

Two normal navigations to the root in the same fresh, signed-out Playwright Chromium
context with HTTP caching enabled showed Resource Timing transferSize of 259,813 and
16,679 bytes for JS and CSS on first visit, then zero for both and all three loaded
fonts with positive decoded sizes. This verifies immediate reuse only. Repeat with
`page.goto` twice, inspect resource entries after fonts settle, then repeat in a new
context. Check current names in root HTML before repeating `curl -sSLD - -o /dev/null`
for each asset.

The [Pages workflow](../.github/workflows/deploy.yml) publishes static dist files via
[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).
The current deployment has no per-path header control. One-year immutable caching remains
a hosting limitation. If a configurable edge becomes available, use
`public, max-age=31536000, immutable` for content-hashed assets only. Keep HTML and
the worker revalidating and exclude stable font paths. Worker Cache Storage is separate
from the host's HTTP cache. Recheck production after any separately authorized deployment.

## Links and claims

- The www host redirected to the canonical root. Favicon and 1200 × 630 social image
  returned 200 with SVG and PNG types. Existing artwork says “free · forever · no sign-up”.
  Future pricing is an owner commitment outside this technical check. The description,
  Open Graph and Twitter text describe current capabilities only.
- Both old and canonical GitHub URLs led to the [project](https://github.com/karan-gera/paletteport)
  and [license](https://github.com/karan-gera/paletteport/blob/main/LICENSE) (200).
  The [issue form](https://github.com/karan-gera/paletteport/issues/new) led to sign-in
  with the correct return URL. No issue was submitted.
- The generation cap is defined in [colorTheory](../src/helpers/colorTheory.ts).
  [Storage](../src/helpers/storage.ts) and [share encoding](../src/helpers/urlShare.ts)
  support the local save and link disclosures. Dev smoke in isolated Chromium opened
  a five-color URL and selected Inter in UI elements. All observed requests were
  same-origin and all three descriptions included the cap.

## Repeatable candidate checks

Run `npm ci`, `npm run build`, `npx playwright install chromium --only-shell`, then
`node scripts/cache-check.mjs` or the full `npm run test:browser`. The focused test
uses a fresh context and temporary dist copy. It checks hashed JS/CSS names, repeat
navigation and entry assets served by the worker, and all three descriptions. Installation
skips six optional WOFF2 files (201,656 bytes on disk). Selecting Inter fetches one
preview font and reuses it offline.

The test changes only the HTML title in the copy, reruns the real worker generator,
requests an update online and checks that both caches coexist while the old tab is open.
It disconnects, closes that tab, boots the new title offline and checks cache retirement
and preference retention. It then repeats with the original HTML and verifies the
original cache key. This simulates complete same-origin deployments, without CDN
propagation delays or mixed build files.

### Local results

- Clean install on Node 24.24.0, build and postbuild passed. Vite warned about the
  entry chunk exceeding 500 kB before gzip. Lint passed with the existing
  CircleWipeOverlay dependency warning. Full and production npm audits each found zero vulnerabilities.
- Unit and coverage runs each passed 580 tests with four TODOs. Coverage was 90.02%
  statements, 83.58% branches, 91.93% functions and 91.16% lines.
- Isolated dev smoke, focused production cache regression, and the existing browser
  storage, extraction, warm offline and offline restart checks passed. The upgrade
  regression waits for an installed worker before disconnecting. Merely seeing a second
  cache key can precede completion of its downloads.
- The coordinator is running timed startup budgets on the combined branch due to
  local CPU contention. Thresholds are unchanged. No deployment or release performed.
