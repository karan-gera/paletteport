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
Use a fresh isolated Chromium profile for manual smoke checks. Never use Waterfox.

- **#29 recovery** — `node scripts/library-keyboard-check.mjs http://localhost:5173/`.
  Tab to the library, navigate, load, edit and delete. Separately, seed
  `color-palette:saved` with a valid record and a copy with a distinct ID
  and string-valued tags. Attempt a save. Verify draft retention, exact raw
  backup, cancel without changes and confirmed repair keeping the good record.
  Check that unrelated keys survive and a stale confirmation is rejected.
- **#35 accessibility** — `node scripts/accessibility-check.mjs http://localhost:5173/`.
  The script intercepts a dev module to delay contrast results. Check focus
  return, Tab in both directions, Escape, native activation, named controls,
  status text, contrast scrolling and reduced motion.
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
