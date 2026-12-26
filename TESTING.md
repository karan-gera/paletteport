# Testing PalettePort

Use [TODO.md](TODO.md) for sprint status and PR links. The foundation (#28)
and six sibling PRs are separate. Run each check on a checkout containing its
implementation. Repeat on the integrated SHA before closing beta gates.
Local reports describe individual runs. Hosted CI and deployment need separate evidence.

## Clean checkout

Use Node 24.24.0 from `.nvmrc`. Run from the project root. Repeat the install
after switching branches and rebuild after changing app or worker code.

```sh
nvm use
npm ci
npm run lint
npm test
npm run test:coverage -- --maxWorkers=2
npm run build
npx playwright install chromium --only-shell
npm run test:browser
```

The two-worker limit reproduces the local coverage reports. The workflows run
coverage with default concurrency. For a dependency review run both `npm audit`
and `npm audit --omit=dev`. Record the date and any accepted advisories.
Use an idle machine for timing checks. Save failures and rerun unchanged after
resolving resource contention.

## Foundation production checks · #28

[The browser script](scripts/browser-check.mjs) serves the production build
on loopback. It checks a blank route and a five-color link, each with and
without the welcome-dismissed flag. Each combination uses three fresh
Chromium contexts with 150 ms latency, 1.6 Mbps down and 4× CPU slowdown.
All limits are strict. Workers are blocked for startup samples. Returning visits simulate
dismissal of the welcome dialog with an otherwise fresh profile.

| Per route and welcome state | Required |
| --- | --- |
| Largest sample | gzip JS < 175,000 bytes, transfer < 275,000 bytes, DOM < 700 elements |
| Median | 0 < LCP < 2,500 ms, CLS < 0.05, blocking time < 200 ms |

The same command checks welcome focus and layout, failed palette and collection writes, full and blocked
storage, color-name and picker retries, extraction and offline behavior. A
temporary profile installs online before a warm offline reload and a browser
restart offline. A first visit without a network connection cannot install the app.

## Sprint checks by branch

See the matching `reports/beta-<name>.md` on each branch for fixtures,
measurements and limitations. For example, on `beta/recovery` read
`reports/beta-recovery.md`. These paths may be absent on the foundation.
Use isolated profiles and synthetic data. Clipboard tests can replace the
system clipboard, so run them where that is safe.

### Production build

| Branch | Additional command after the clean build | What to inspect |
| --- | --- | --- |
| #30 maintenance | `node scripts/profile-hints.mjs` | Toggle hints in normal and reduced motion. Compare layout counts and frame gaps on the same host. The first callback measures scheduling, not paint. |
| #32 release | `node scripts/cache-check.mjs` | Also included in this branch’s `test:browser`. Check metadata, hashed entries, repeat visits, on-demand Inter, waiting worker, offline activation, cache retirement and rollback in a temporary build copy. |
| #34 compatibility | `npx playwright install chromium firefox webkit` then `npm run test:compatibility` | Check keyboard and pointer actions, share, ASE signature, font fallback, motion, CVD filter references, persistence and view bounds. The smallest viewport also exercises a worker update and warm offline reload. |

The compatibility suite uses 1280×800, 1024×640, 853×533 and 640×400 CSS pixels
per engine. Chromium reads the clipboard back. Firefox and WebKit check write
success. Font decoding can succeed even when the browser displays fallback text.

### Development server

Run `npm run dev` and use the printed loopback URL in a second terminal.
Use a fresh isolated or headless Chromium profile by default. Use Helium only
when an existing session, login, extension or other personal state is essential
and unavailable in isolation. Never use Waterfox unless explicitly authorized
in the current request. Record unavailable browsers and skipped interactions.
A successful HTTP response alone cannot verify a workflow.

- **#29 recovery** — `node scripts/library-keyboard-check.mjs http://localhost:5173/`.
  Tab to the library, navigate, load, edit and delete. Separately, seed
  `color-palette:saved` with a valid record and a copy with a distinct ID
  and string-valued tags. Attempt a save. Verify draft retention, exact raw
  backup, cancel without changes and confirmed repair keeping the good record.
  Check that unrelated keys survive and a stale confirmation is rejected.
- **#35 accessibility** — `node scripts/accessibility-check.mjs http://localhost:5173/`
  and `node scripts/preview-accessibility-check.mjs http://localhost:5173/`.
  The first script intercepts a dev module to delay contrast results. Check focus
  return, Tab in both directions, Escape, native activation, named controls,
  status text, contrast scrolling and reduced motion. The second checks headline
  and subtitle alignment, visible keyboard focus and focus return after editing
  in the hero, editorial and poster preview layouts.
- **All branches** — add and lock colors, reroll, edit, undo and redo, save,
  reopen, share, export a palette and PNG, then reload. Check that shortcuts
  leave text input alone. Extract an opaque red/blue image and expect two
  distinct colors. Repeat with one color transparent and expect only the opaque
  color. Check native picker selection and cancellation where supported.

### Unit and hook coverage · #33

Run `npm test -- src/__tests__/hooks/useColorEditing.test.ts` for a focused
example. Use the full coverage command above for trends. The quality report
compares 580 tests at 91.16% lines with 604 at 95.90% on its own branch.
Four future radial/conic cases remain. Remeasure the integrated checkout
before prioritizing gaps in color math, palette controls and motion.

[Vitest configuration](vitest.config.ts) includes helpers, hooks and library
TypeScript. The enforced floors are 82% statements, 76% branches, 78% functions
and 83% lines. Aim for at least 85% lines on helpers and 90% on useHistory.
Focused DOM regressions run in jsdom outside that coverage denominator.

- Mirror each helper or hook under `src/__tests__/helpers` or `src/__tests__/hooks`.
  Start with a failing regression. Use `renderHook` and `act` for state changes.
  Assert observable results, including failure and cancellation paths.
- Check color conversions at boundaries such as hue 360. For randomized
  generation assert ranges and invariants. Exercise mixed locks and the
  default all-locked behavior when a share link omits `locked`.
- Verify history truncation after undo and edit, stable IDs through reorder,
  and repeated redo through a blank final entry. Check gradient saves after
  idle and immediate unload.
- Shared setup clears local storage. Reset modules before importing platform
  constants with stubbed globals. Restore spies and globals after each test.
  Inspect binary signatures via `new Uint8Array(await blob.arrayBuffer())`.
  Doubles cover clipboard denial, download calls and picker failures.
  Native UI, OS permissions and rendered pixels require browser checks.

## Remaining release evidence

1. Repeat the five-color workflow at native desktop zoom of 100%, 125%, 150%
   and 200%. Open hints with `/`, check outer groups, close hints, click add,
   and scroll welcome and export dialogs. Record clipping, overlap and font
   fallback. Test branded Safari separately if claiming support.
2. With a real screen reader, verify dialog names, focus return, virtual-cursor
   navigation, validation errors and spoken save/share feedback. Record actual
   announcements, timing, OS, browser and assistive technology versions.
3. Repeat on clean and existing profiles, with normal and reduced motion,
   keyboard and pointer, online and throttled networks, warm and cold offline.
   Recheck the deployed origin only after an authorized rollout. Inspect
   HTML, worker and asset headers and repeat navigation with HTTP caching enabled.
4. Record SHA, environment, commands, observed results, skips and defects in
   the release issue. Attach hosted checks separately. Track human feedback
   under B-10 with severity and disposition.

## Test inventory and regression reference

Paths below are relative to [src/__tests__](src/__tests__). Run a single file
with `npm test -- src/__tests__/helpers/colorTheory.test.ts` or iterate with
`npm run test:watch`. The foundation suites below are available before the
sibling branches land.

### Color math and presentation

- [colorTheory](src/__tests__/helpers/colorTheory.test.ts) covers hex parsing
  with and without `#`, primary hues (0°, 120°, 240°), achromatic saturation,
  channel clamping and round trips within rounding tolerance. Verify all six
  clipboard formats, including variable names and punctuation.
- **Hue wrap regression** — at 360°, dividing directly by 360 placed the hue
  outside every half-open sector. Red could turn gray in generated presets.
  `(((h % 360) + 360) % 360) / 360` maps full turns to zero and handles negative
  hues. Keep the 360° = 0° assertion alongside 361° and negative inputs.
- Exercise all seven relationships and eight presets with structural checks.
  Cover empty references, monochromatic hue, pastel lightness, preset tolerance
  and the warm range crossing zero. Tints must get lighter and shades darker
  allowing ties. Tones preserve lightness within rounding tolerance.
- [contrast](src/__tests__/helpers/contrast.test.ts) anchors relative luminance
  at black (0), white (1) and mid-gray (`#808080`, about 0.216). Green should
  outweigh red. Verify symmetry, identical colors at 1:1 and black/white at
  21:1. Check inclusive cutoffs at 3, 4.5 and 7. Rounding before grading
  risks labeling a failing pair as passing. Check large-text-only summaries.
- [colorNaming](src/__tests__/helpers/colorNaming.test.ts) allows the nearest
  dataset name to evolve. Require a nonempty name and a nullable CSS name.
  Exact CSS matches still matter (`#00ff00` is lime). A near-miss type check
  cannot establish the Oklab threshold.
- See also `colorHarmony`, `paletteVisualization`, `paletteCollections` and
  `helpSearch` for scoring, preview roles, filtering and search ranking.

### Persistence, sharing and identity

- [storage](src/__tests__/helpers/storage.test.ts) checks safe reads of missing,
  malformed and non-array values, migration of missing tags, copied color
  arrays, generated IDs, ISO timestamps and targeted edits. A fallback empty
  list must never serve as permission to overwrite damaged records.
- Exercise rename conflicts, reassignment on collection removal, replacement
  versus merge, duplicate counts, invalid files and mixed valid/invalid rows.
  Test quota and access errors separately. #29 adds `libraryRecovery.test.ts`
  for write validation, raw backups, rollback and confirmation races.
- [urlShare](src/__tests__/helpers/urlShare.test.ts) covers clean empty URLs,
  normalized lowercase colors, invalid input and cleanup via `replaceState`.
  Short lock masks pad with true and long masks truncate. Keep a separate
  all-unlocked case because the encoder omits that mask.
- [useHistory](src/__tests__/hooks/useHistory.test.ts) guards against redo
  resurrecting abandoned edits. Start at the end of `[a, b, c]`, undo twice,
  then push `d`. Expect `[a, d]` with redo disabled. Also check endpoint no-ops,
  both directions at a midpoint, clamped replacement and empty history.
- `sessionHistory` and `usePaletteColors` complement storage tests. Check the
  2,048-entry cap, index adjustment, eight-hour session expiry and migration
  to versioned snapshots. Duplicate or missing IDs can leave old swatches
  visible even when the history cursor is correct. See B-10a in [TODO.md](TODO.md).

### Export and gradient fixtures

Use `#ff5733`, `#3498db` and `#2ecc71` in
[exportFormats](src/__tests__/helpers/exportFormats.test.ts). Check indexed
CSS variables, JSON array order, Tailwind keys and SCSS prefixes. A nonempty
Blob can still be unreadable to the target application.

| Format | Regression anchor |
| --- | --- |
| GPL | `GIMP Palette` header and RGB 255, 87, 51 for the first swatch |
| Paint.NET | Opaque AARRGGBB gives `FFFF5733` |
| ASE | First four bytes spell `ASEF` |
| ACO | First big-endian unsigned 16-bit value is 1 |
| Procreate | ZIP signature starts with `PK` |

Signatures alone cannot verify successful import. See `imageExport`,
`gradientGenerator`, `useGradientStops` and `GradientExportDialog` for output
and editing behavior. Keep radial and conic cases in
[future](src/__tests__/future/gradientGenerator.test.ts) until implementation.
When activating a stub, move its behavior into the matching active suite.

### Image extraction

**Module:** [src/helpers/extractFromImage.ts](src/helpers/extractFromImage.ts)

Image extraction passes canvas RGBA data to a pure, deterministic quantizer. Exact
RGB duplicates are collapsed into weighted source colors before k-means runs, so
frequent pixels still influence cluster centroids without creating duplicate
starting points.

The regression suite covers the following cases.

- Every-third-pixel sampling without breaking RGBA tuple alignment
- Alpha values passing unchanged from the sampler into the quantizer cutoff
- The shipped default of 10 colors and custom requested counts
- Lowercase six-digit hex output plus exact red, white, black, and one-pixel cases
- Deterministic output for repeated calls with identical pixel data
- Deduplication and requests larger than the image's distinct-color count
- Fully transparent pixels and alpha values of 128 being excluded. Pixels above the cutoff
  remain eligible
- Empty, malformed, non-finite, zero, negative, and fractional-below-one inputs
- Channel clamping and dominance ordering by represented source-pixel count
- Duplicate-centroid repair using the most separated distinct source color

**Duplicate swatches.** The component previously seeded `k` centroids from raw
samples. Repeated pixels could therefore create repeated centroids and duplicate
swatches, especially when the requested count exceeded the number of distinct
image colors.

### Keyboard, motion and UI boundaries

- `platform` checks modifier labels and platform precedence. `useKeyboardShortcuts`,
  `useListKeyboardNav`, `useFocusReturn` and `useModalOverlayFocus` cover
  routing, navigation, focus trapping and return.
- `preferences`, `useTheme`, `useCVD`, `usePrefersReducedMotion`,
  `useFirstVisitWelcome`, `useDialogState`, `useUIPanels`, `usePresetControl`
  and `useViewNavigation` cover settings and workspace transitions.
- [Component regressions](src/__tests__/components) include
  `AnimatedPaletteContainer`, `AppErrorBoundary`, `GradientExportDialog` and
  `NotificationToast`. Verify broader interactions and visual behavior in an
  isolated browser. Inspect actual SVG filter output separately from CSS references.

## Mocking reference

| Dependency | Technique |
| --- | --- |
| Storage | Use jsdom localStorage. [Shared teardown](src/__tests__/setup.ts) clears it. Spy on the relevant Storage method to simulate access denial or quota errors. |
| Location | Stub with `vi.stubGlobal('location', ...)` before reading a URL. Reset modules before dynamic import for module-level reads. |
| Platform | Stub navigator with `platform: 'MacIntel'` or `'Win32'`, reset modules and import the helper dynamically. Check `userAgentData.platform` precedence and unknown modifier passthrough. |
| Object URLs | Supply create and revoke spies, keeping the URL constructor usable for URL parsing. |
| File import | Use a jsdom File and FileReader for valid, malformed and incomplete JSON. |
| Download | Spy on anchor creation or click. Check filename, cleanup and Blob bytes separately. |
| Clipboard and EyeDropper | Simulate rejection, cancellation and missing APIs. Check real permissions and interaction in a compatible isolated browser. |
| Color names | Use the real cached dataset for name lookups. Exercise delayed loading and retry in the browser. |

Restore spies and call `vi.unstubAllGlobals()` after stubbing globals. Module
cache resets alone leave global replacements in place.

## Test-first plan

1. Define one observable contract and write the failing test. Run that file
   alone and check the failure reason before editing production code.
2. Implement the smallest fix, rerun, then cover boundaries, cancellation and
   negative paths. Assert serialized state, rendered behavior or focus when
   successful callback dispatch alone could hide a regression.
3. Run coverage, lint, build and the relevant browser workflows. Review
   threshold increases when a new baseline is reproducible. Explain any
   proposed reduction in the PR.
4. After integration inspect remaining uncovered branches in `colorTheory`,
   `usePaletteColors` and `useCircleWipe`. Recheck preset clear paths,
   gradient SVG encoding, invalid dimensions and Tailwind fallbacks before
   retiring earlier coverage work. Extend browser checks for platform behavior.

### Proposed spec-driven pilot

Trial [OpenSpec](https://github.com/Fission-AI/OpenSpec) on one future offline
startup or cache change before considering project-wide adoption. This proposal
does not require installation for normal tests.

- State the problem and non-goals. Describe observable requirements such as
  closing the last old tab before activating a waiting worker.
- Add a design note only for architecture changes. Start each task with a
  failing scenario and link each requirement to a Vitest or Playwright case.
- Verify the implementation against the scenarios. Keep the tool only if it
  improves implementation or review beyond the tests and issue record.
  Otherwise retain the scenario conventions alone.

## First color-name import

Build the baseline (measured here at `5a54c39`) and candidate separately with
the same lockfile and Node version. Keep the baseline output outside the
candidate checkout. From the candidate root, run:

```sh
npm run build
npm test -- compactColorNames colorNaming
node scripts/benchmark-color-import.mjs /path/to/baseline/dist
```

The optional baseline enables a browser comparison of all installed colors
and selected boundary and CSS alias cases. The benchmark serves the actual
lazy chunk with gzip on loopback, checks one request and its encoded body
size, and alternates fresh page loads in headless Chromium at 4× CPU slowdown.
It discards four warmups and reports medians across 20 samples per build.
Service workers are blocked during timing. The browser suite separately
checks lazy loading, retry and offline behavior.

On macOS arm64 with Node 24.24.0, the chunk went from 53,522 to 44,488 bytes
gzip and 44,912 to 39,263 bytes Brotli (Node defaults). Median dynamic import
time went from 8.75 to 7.30 ms. Time from response end to import resolution
went from 7.50 to 6.15 ms. This interval includes scheduling and evaluation,
and some parsing may overlap transfer. These are local observations, not CI
thresholds or end-to-end interaction timings.
