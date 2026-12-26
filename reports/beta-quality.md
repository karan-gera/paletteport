# Beta unit and hook coverage

Measured on Node 24.24.0 after `npm ci` against `fix/beta-audit` at `04746f2`. Both runs use Vitest V8 over the existing helper, hook and library TypeScript files. No production files, exclusions, thresholds or test configuration changed.

## Checks

| Run | Lines | Statements | Functions | Branches | Passing tests |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base | 91.16% (1868/2049) | 90.02% | 91.93% | 83.49% | 580 |
| Quality | 95.90% (1965/2049) | 94.29% | 97.45% | 85.86% | 604 |

The full suite passed under `npm run test:coverage -- --maxWorkers=2`. The 24 added cases covered 97 additional lines. Four radial and conic gradient TODOs remain. The focused `npm test` run, production build including offline postbuild and lint passed. Lint retains the existing CircleWipeOverlay dependency warning. The coordinator is running timed production checks separately on the combined branch.

## Behaviors covered

- Editing and variations commit against the latest palette without mutating history. Switching panels and cancelling leave history untouched.
- Rearranging handles index zero, deselection, clearing the selection after a swap and exit with a pending selection.
- Preset cycling starts from an unmatched palette, advances and wraps with lock confirmation. Inactive rerolls and unknown presets leave the palette alone.
- Gradient edits survive remount after an idle save or immediate page unload. Portrait PNG export covers stop placement, dimensions and encoder failure.
- Shared links preserve the path, colors and mixed lock states. If all colors are unlocked, the link omits the `locked` parameter and reopens with every color locked.
- Browser API tests cover clipboard denial, missing or cancelled native picking and text and binary downloads.
- Replacement notifications receive their full display time. Repeated dismissal keeps help closed.

The browser API unit tests use doubles. They do not validate native chooser UI, OS clipboard access or PNG pixels. An isolated Playwright Chromium session against `npm run dev` loaded a two-color link, verified mixed lock states, reversed the swatches and saved a new hex value.

## Remaining gaps

Of 84 uncovered lines, 28 are in color theory, 12 in palette color controls and 12 in the circle wipe hook pending cleanup. Storage and theme account for seven each, export formats six and gradient persistence error handling four. The remaining eight are spread across contrast, gradient generation, image export, first visit, history and keyboard navigation. Recovery tests and cleanup targets remain with their respective tickets.
