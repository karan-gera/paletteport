# Sprint B engineering checks

The patch was tested on the beta audit base (`fcd3b26`) and applied separately
to a temporary archive of `5d64c1d`. The archive contains eight pending changes
and is only a compatibility check. Node 24.24.0, isolated headless Chromium.

## Startup

The build prints the gzip size of emitted entry chunks and their static imports.
It also ranks module groups by Rollup's rendered length before minification.
Those group lengths help identify large dependencies and cannot be added up to
predict compressed transfer size. The browser check includes dynamically fetched
startup scripts and remains the budget gate.

Radix triggers share the root Slot implementation. Gradient initialization
loads independently of the exporters. The color conversion API remains available
to other tools. Recheck the Radix version pins when upgrading Slot.

| Check | Audit baseline | Sprint B | Combined with Sprint B |
| --- | ---: | ---: | ---: |
| Maximum JS gzip bytes | 171,912 | 169,983 | 171,111 |
| Maximum transfer bytes | 265,819 | 263,890 | 265,236 |
| Largest median LCP, ms | 1,672 | 1,648 | 1,664 |
| Largest median blocking time, ms | 126 | 118 | 78 |
| Maximum DOM nodes | 412 | 412 | 412 |
| Largest median layout shift | 0 | 0 | 0 |

Each configuration ran three times for blank and shared palettes on first and
returning visits. Timing varies with host load. All original budgets remain in
force. The combined build has 3,889 bytes left under the 175,000-byte JS limit.

## Reproduction and limits

Run `npm ci`, `npm run lint`, `npm test`, `npm run test:coverage`,
`npm run build` and `npm run test:browser` with the pinned Playwright Chromium
shell installed. Vitest ran with three thread workers for coverage.

- Standalone passed 594 tests at 92.82% line coverage. Combined passed 650 at
  97.74%. Both retain four pending cases and the known CircleWipeOverlay warning.
- CI reports statement, branch, function and line coverage. Their minimums are
  90%, 83%, 92% and 91%. History has a separate 90% line minimum.
- The browser test verifies that undo restores a deleted swatch, locks reset
  when the page reloads and redo still removes the right swatch.
- A local fixture serves the real service worker with small synthetic shells.
  It exercises failed installation, continued offline use from an old tab,
  waiting activation, cleanup and preservation of an unrelated cache.
- Storage tests import 4,096 palettes and exercise rollback and retry after
  exhausting the jsdom quota. Actual device quotas and eviction policies vary.
