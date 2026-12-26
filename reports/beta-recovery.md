# B-10 · Alpha feedback and library recovery

## Triage

The sprint tracker snapshot reported no open issues. The project root's local BUGS.md lists 14 fixes and one unresolved zoom issue. The closed items below reflect the log's status, without a fresh cross-platform retest of each item.

| Area | Evidence and disposition |
| --- | --- |
| Data loss | P0. Mixed saved records could lose malformed tags on save, duplicate IDs could delete multiple entries, and bulk replacement bypassed existing-data checks. Addressed here. |
| Correctness | Drag locks, URL encoding and platform picker behavior marked fixed. Repeated redo is tracked separately as completed B-10a. |
| Accessibility | Small buttons, keyboard hint wrapping, export navigation, fade hit testing, toolbar focus and theme activation marked fixed. Further keyboard and focus work belongs to accessibility. |
| Performance | Drag stutter, saved-palette layout shift and color vision animation blocking input marked fixed. |
| UX | Perceptual picker and preset alignment marked fixed. Browser zoom and narrow viewport overflow remain assigned to compatibility for beta verification. |

## Reproduction and outcome

In disposable storage, seed a valid palette alongside a second record with a non-array tags field. Save a new palette. Previously this rewrote the tags to an empty list. Nine malformed or duplicate record cases failed against the original helper.

Mutations now validate both lists before writing. Missing legacy tags remain supported. File import counts skipped malformed and duplicate entries. Open distinguishes inaccessible storage from damaged data. Save retains the draft on failure.

Open offers the exact affected list as a text download for manual repair. Reset requires a separate confirmation naming the list and showing how many readable entries will remain. It keeps the first readable entry per ID or collection name. An unparseable list has zero recoverable entries. Each list requires its own decision. A stale confirmation is rejected. No history, preference, or other application keys are cleared.

Browser storage has no transaction across keys. Combined imports and collection edits attempt rollback if the second write fails. A browser that revokes all access during rollback can prevent restoration.

## Verification

- Used npm ci in this worktree. All test data was synthetic.
- Isolated Chromium against npm run dev verified failed save with draft retained, exact raw download, cancel without mutation, confirmed recovery retaining the good record, then mixed file import with a skipped-record notice.
- Regression tests cover mutations, import, raw backup, blocked reads, stale confirmation, quota failure, rollback and key isolation.
- Production build passed. Lint reported only the existing CircleWipeOverlay dependency warning.
- Full Vitest coverage with two workers passed with 596 tests and four todos. Overall statement coverage was 90.14% and branch coverage was 84.10%. Storage reached 93.85% statements and 91.13% branches.
- The existing isolated Chromium storage scenarios passed against the dev server for palette quota, collection quota, full storage and blocked access. Timed production budgets remain with combined verification and CI.

## Review follow-up

- Keyboard events now belong to the focusable saved palettes region. Child buttons keep native activation. The isolated Chromium regression in `scripts/library-keyboard-check.mjs` reached the region with Tab, moved both directions, loaded the second palette, activated the first edit button independently, and deleted the selected second palette.
- Legacy and imported three-digit hex values expand to six digits before rendering or sharing. The original storage text remains available for raw backup. The focused suite passed 88 tests including RGB and URL round trips. The original recovery smoke passed again.
- Follow-up on filter navigation. Editing ends when the record leaves the results. The expanded isolated Chromium check passed for search followed by Enter, collection filtering followed by arrow navigation and deletion, arrow navigation with collection and tag buttons focused, native Enter on a tag, and ignored Delete and Backspace on filters. Targeted OpenDialog lint and browser script syntax checks passed.
- Light-theme focus regression. The saved list now draws a two-pixel foreground outline inside its bounds. Negative horizontal margins were removed and scroll fades are inset. Isolated Chromium reproduced the clipping before the fix and passed the computed style and four-edge screenshot checks after it, including a temporary integration with PR #34 at 7a6dd73. OpenDialog lint and script syntax checks passed.
