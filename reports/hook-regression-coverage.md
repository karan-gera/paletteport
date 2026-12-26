# Hook regression coverage

Run `npm ci` and `npm run test:coverage` on main at `f33a462` and again with this test patch. Both runs use the repository's Vitest V8 configuration on Node 24.24.0. The figures cover TypeScript under `src/helpers`, `src/hooks` and `src/lib`. UI components and browser rendering are outside this measurement. No thresholds, exclusions or production code changed.

| Metric | Main | With regression tests | Newly covered |
| --- | ---: | ---: | ---: |
| Branches | 86.96% (1054/1212) | 90.59% (1098/1212) | 44 |
| Lines | 96.13% (2042/2124) | 97.22% (2065/2124) | 23 |
| Statements | 94.58% (2357/2492) | 96.02% (2393/2492) | 36 |
| Functions | 97.58% (484/496) | 98.38% (488/496) | 4 |

Main varied by one branch across runs (1053–1054 covered). The table uses the higher baseline. The new tests control both random choices for triadic and split-complementary accents and verify their hues against red. Two consecutive runs covered 1098 branches.

The suite grew from 636 to 658 passing cases. Four existing todos remain. The 22 new cases exercise these behaviors.

- Palette replacement resets undo and redo, preserves lock alignment and fills missing locks. Generated additions respect capacity. Rerolls use locked references or a fresh seed and undo as one step.
- List deletion follows the active selection. Modal focus recovers from outside the overlay and leaves ordinary keyboard events alone.
- Interrupted theme fades release the cover. Late input updates the target before reveal. Switching to reduced motion resolves a pending color vision filter.
- A first-time visitor can dismiss the welcome dialog even when storage access throws.

## Remaining gaps

114 branch outcomes and 59 lines remain uncovered. Examples include keyboard shortcut guards, color conversion paths, circle wipe lifecycle and export error handling. Pending work in #39 and #40 is excluded from both snapshots, including separate tests for gradient editing, image extraction, OKLab conversion and circle wipes. The totals will need remeasurement after those changes land.

The focus and transition tests use jsdom, synthetic events and controlled timers. They check event cancellation, state and DOM attributes. Visual timing, native tab order and browser-specific rendering still need browser verification.
