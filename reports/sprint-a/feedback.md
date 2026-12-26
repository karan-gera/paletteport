# Desktop beta feedback and release copy

Local source review on 2026-12-25 at `5d64c1dadb0c2c6148d8d19b3618cb243347d0f1`. Draft only. No outreach, tracker refresh, publication or deployed-site checks. Paths below refer to this commit. B-10 and B-11 remain open.

## B-10 · human feedback

The earlier snapshot in `reports/beta-recovery.md` recorded zero open issues and a local log with 14 fixes and one zoom issue. No new human reports were supplied for this review. The snapshot cannot establish current issue counts or substitute for human testing.

| Prior evidence | Disposition for the release owner |
| --- | --- |
| P0 data loss · mixed records, duplicate IDs and unsafe replacement | #29 reports fixes. Repeat on the integrated build using disposable records. Check raw backup fidelity, cancel without writes, confirmation and retained readable records. Escalate any unexpected mutation. |
| P1 proposed · zoom overflow blocking controls | #34 reports smaller viewport tests. Attach native zoom evidence for each target browser. Keep blocked actions open until reproduced and fixed or explicitly deferred. |
| Other historical fixes · correctness, accessibility, performance and UX | Keep the original log status. Link any recurrence to the old item and retest on the reported platform. Real screen reader results are pending. |

### Intake draft for an authorized test round

> using sample data on desktop, make a palette, save it, reopen it and export it. what did you expect, what happened, and where did you get stuck? could you finish another way? please include the version from about, browser and os versions, zoom, input method and any assistive technology used. leave out private images, share links, storage dumps and personal details.

Use one row per distinct symptom. Keep sensitive reports private. Link duplicates while preserving different environments and outcomes. Record the channels reviewed and cutoff date even if a round returns no reports.

| ID / date / source | Build / environment | Steps / expected / actual / frequency | Category / severity / workaround | Owner / status / due date | Fix and retest evidence or deferral decision |
| --- | --- | --- | --- | --- | --- |
| _pending intake_ | | | | | |

Classify as data loss, correctness, accessibility, performance or UX. Proposed priorities use impact. P0 covers destructive writes, critical exposure or a core task blocked without a safe workaround. P1 covers major disruption with a workaround. P2 covers lesser friction. Escalate credible P0s immediately and pause the affected rollout. Reproduce with synthetic data before changing records. For each P0/P1, capture the fixing SHA, retest environment and observed outcome, or an explicit owner decision with rationale, residual risk, workaround and revisit date. A deferral leaves any applicable release blocker in force. Review unresolved and unconfirmed reports at sign-off.

## B-11 · claims review

| Surface | Local finding | Before publication |
| --- | --- | --- |
| HTML, Open Graph and Twitter descriptions | All three say “up to 10 colors” and describe browser saves without an account. Both add guards in `usePaletteColors.ts` use the same cap. | Recheck built descriptions and try adding an eleventh color. Test 11-color share links and imports separately. The generation cap does not establish a limit on decoded or imported lists. |
| Both social cards | Visually inspected `public/og-image.png`, blob `5540cf4ddd51c810fa77491382f28d15092b1bc0`. It says “free · forever · no sign-up”. | P0 owner decision on permanent pricing. Suggested replacement “up to 10 colors · no sign-up”. Verify final pixels and both image URLs. |
| Release identity | Package and README identify `0.24.0-alpha.1`. About still says public alpha. Help uses the build version. | Align the approved version, stage, About, README, Help, tag and notes before calling this beta. |
| Storage, links and offline use | `reports/beta-release.md` documents profile limits, URL exposure, worker installation and optional fonts. `reports/beta-recovery.md` records rollback limits across storage keys. | Keep the caveats below. Avoid guarantees of recovery, privacy or offline availability. |
| Comparisons and browser support | No comparison in this draft. Earlier Chromium, Firefox and WebKit checks in `reports/beta-compatibility.md` cover selected scenarios. | Name only verified browser versions. Verify Safari separately. Before any comparison, refresh first-party URLs, dates, prices, quotas, plan limits and unknowns in `COMPETITOR_RESEARCH.md`. |

Repeat the source check from the repository root with Python 3. Set `ref` to the final candidate for a recheck. A changed artwork hash requires visual review.

```sh
python3 - <<'PY'
from html.parser import HTMLParser
from subprocess import check_output
import re
ref = '5d64c1d'
def read(path):
    return check_output(['git', 'show', ref + ':' + path], text=True)
class Meta(HTMLParser):
    def handle_starttag(self, tag, attrs):
        if tag == 'meta':
            a = dict(attrs)
            values.setdefault(a.get('name') or a.get('property'), []).append(a.get('content'))
values = {}
Meta().feed(read('index.html'))
cap = int(re.search(r'export const MAX_COLORS = (\d+)', read('src/helpers/colorTheory.ts'))[1])
assert cap == 10
assert read('src/hooks/usePaletteColors.ts').count('base.length >= MAX_COLORS') >= 2
description, = values['description']
assert 'up to 10 colors' in description and 'without an account' in description
for key in ['og:description', 'twitter:description']:
    assert values[key] == [description], key
for key in ['og:image', 'twitter:image']:
    assert values[key] == ['https://paletteport.app/og-image.png'], key
print(description)
art = check_output(['git', 'rev-parse', ref + ':public/og-image.png'], text=True).strip()
assert art == '5540cf4ddd51c810fa77491382f28d15092b1bc0', 'review changed social artwork'
print(art)
PY
```

## Unpublished release notes draft

### desktop workspace reliability

generate palettes of up to 10 colors, extract colors from images, check contrast and export without an account. you can now cancel image extraction and use the keyboard to reach gradient stops, image swatches and preview text.

failed saves keep your draft open for retry. if a library list is damaged, download its raw backup from open before confirming a reset. a reset discards unreadable entries and keeps only the first valid entry for each palette id or collection name. later duplicates are deleted. an unreadable list may have no recoverable entries. a raw backup may need manual repair before import.

saves belong to this site and browser profile. export backups before clearing site data or switching profiles. share links include colors and can include locks. anyone with the link can see them, and the address may appear in browser history and host logs.

open online first and allow setup to finish. the workspace can then reopen offline while the browser retains its files. select preview fonts online after setup and updates to cache them. otherwise a system font may appear. to pick up an installed update, close all app tabs and reopen online.

this build targets desktop browsers. mobile layouts are still in development. report problems through the issue link in about. github may require sign-in.
