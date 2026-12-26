# PalettePort release TODO

Last updated: 2026-12-25

This file is the active release backlog. `AUDIT.md`, `PERFORMANCE_AUDIT.md`,
`TESTING.md`, and `COMPETITOR_RESEARCH.md` contain the evidence behind it.
Update this file when work lands; do not add duplicate speculative plans here.
`RELEASE_ROADMAP.html` is the filterable read-only report view.

## Status conventions

- `[ ]` open
- `[x]` implemented on the named branch with local evidence. A checked item does not imply merge, hosted CI success or deployment
- **P0** blocks the named release
- **P1** should land in the named release; moving it requires a written decision
- **P2** may move without blocking the release
- Every completed engineering item must satisfy the checks in `AGENTS.md`.

## Current state

### Desktop beta sprint · 2026-12-25

The public site was observed on `0.23.0-alpha.1`. Source version `0.24.0-alpha.1`
is an alpha candidate. These PRs are separate and unmerged. #28 targets main,
the other six target #28 independently. Follow the PR links for changes and
the reports below for local evidence. [Testing instructions](TESTING.md)
cover reruns on a checkout containing each change.

### ✅ Implemented on individual branches

- [x] [#28 foundation](https://github.com/karan-gera/paletteport/pull/28) · `fix/beta-audit` — startup and offline gates B-01 through B-08, dependency patches, storage failure handling, picker draft and color-name retry. See [audit checklist](AUDIT_TODO.md).
- [x] [#29 recovery](https://github.com/karan-gera/paletteport/pull/29) · `beta/recovery` — validate library writes, offer raw backup and confirmed per-list repair, expand shorthand colors and restore Open keyboard navigation. Cross-key rollback is best effort.
- [x] [#30 maintenance](https://github.com/karan-gera/paletteport/pull/30) · `beta/maintenance` — remove unused Hero and Vitest UI, extract library actions and avoid redundant gradient writes. Median layouts per normal-motion hints toggle fell from 19 to one in the local profile.
- [x] [#32 release](https://github.com/karan-gera/paletteport/pull/32) · `beta/release` — dated competitor review, ten-color metadata, unpublished notes, on-demand preview fonts and local worker upgrade/rollback checks.
- [x] [#33 quality](https://github.com/karan-gera/paletteport/pull/33) · `beta/quality` — 24 more tests for editing, swapping, presets, gradients, links, panels and browser API failures. Local line coverage rose from 91.16% to 95.90% on this branch.
- [x] [#34 compatibility](https://github.com/karan-gera/paletteport/pull/34) · `beta/compatibility` — repair narrow desktop controls and scrolling. Twelve Playwright viewport cells passed locally across Chromium, Firefox and WebKit. Firefox used fallback fonts.
- [x] [#35 accessibility](https://github.com/karan-gera/paletteport/pull/35) · `beta/accessibility` — improve shortcut routing, focus, gradient and extraction controls, contrast feedback and motion. Chromium checks sampled focus, accessibility tree and status updates.

Each sibling stores its findings in `reports/beta-<branch suffix>.md`.
Do not add branch test totals together. Keep the following gates open until
the integrated revision has evidence.

### Local foundation sample · 2026-12-24

- 580 active cases and four deferred gradient cases. The helper and hook suite covers over 90% of lines, including 97% of useHistory.
- Clean local build and lint with the accepted CircleWipeOverlay warning.

### Performance on the same foundation sample

Isolated Chromium, local production build, five-color link, 1.6 Mbps download and 4× CPU slowdown. The current gate samples blank and populated routes separately for first and returning visits. The older sample below predates that split.

| Measurement | December sample | Release target |
| --- | ---: | ---: |
| Initial JavaScript | 172 KB gzip | < 175 KB gzip |
| Initial page transfer before background installation | 266 KB | < 275 KB |
| Initial DOM | 458 elements | < 700 elements |
| Median LCP | 1.772 s | < 2.5 s |
| Median CLS | 0 | < 0.05 |
| Median blocking | 185 ms | < 200 ms |
| Cold restart and warm reload after online setup | passed | both pass |

### Other audit findings

- The foundation build’s service worker installs app chunks and fonts in the background. Clearing site data or exceeding quota can remove offline access.
- First interaction loads the detailed name database. Basic hue labels are available immediately.
- The 3840×2160 worker check recorded no main-thread tasks of 50 ms or longer at 6× CPU.
- Use the dated research on #32 for B-11. The foundation copy predates the review.
- The production URL, DNS, GitHub Pages custom domain, and HTTPS redirect are live
  at `https://paletteport.app/`.
- Mobile layout and mobile UI are explicitly outside the desktop release scope.

## Release model

The functional product already exceeds an MVP. An MVP is a scope-validation
concept, not a stability label, so there is no separate MVP milestone here.

### Public alpha

Externally accessible and useful, but explicitly under test. Features or stored
data formats may change. Known limitations are documented. Alpha must not ship
known P0 correctness, security, legal, accessibility, or false-claim defects.

The deployed release identifies itself as a desktop-only public alpha. Formal
alpha closeout requires all `A-*` tasks to pass. Offline support may remain
absent in alpha only if every offline claim is removed.

### Public beta

Feature scope is frozen and expected to survive into v1. The remaining work is
bug fixing and compatibility. The constrained-device and offline requirements are
beta gates, not optional polish.

### v1

Stable supported release. Public URL, versioning, compatibility scope, release
notes, and operational checks are fixed and documented. No known high-severity
release issue remains.

## Public alpha gate

### Release decisions and correctness

- [x] **A-01 P0 — freeze the desktop scope and production URL. ✅**
  - Production URL selected and registered: `https://paletteport.app/`.
  - Root deployment is implemented: Vite uses `/`, the app owns `/` without a
    first-visit redirect, root-relative assets replace `/color-palette/` paths,
    canonical/Open Graph URLs use the production domain, and `public/CNAME`
    declares the custom domain.
  - First visits open directly into the workspace with a one-time orientation
    dialog for help and keyboard shortcuts.
  - The optional promotional page was served at `/landing/` until #19 removed the
    route on 2026-09-13.
  - Spaceship DNS points the apex to all four GitHub Pages addresses, `www` to
    `karan-gera.github.io`, and retains the GitHub verification TXT record.
  - GitHub verified the domain, accepted the repository custom domain, completed
    its DNS check, and has HTTPS enforcement enabled.
  - The 2026-09-12 production smoke test verified the root app and share URL,
    favicon, Open Graph image, core font, optional `/landing/` page, and `www`
    redirect against the successful `main` Pages deployment.
  - Vite `base`, redirect behavior, `CNAME`, landing links, canonical URL, Open
    Graph URLs, favicon, and title have been reconciled for the root domain.
  - Mobile is explicitly unsupported/deferred in the app, About page, and README.
- [x] **A-02 P0 — restore palette reroll fades. ✅**
  - The regression came from the CVD opacity rule overriding the circle's broader
    transition; the shared `.cvd-color` rule now explicitly interpolates the
    background, border, and foreground colors over 200 ms.
  - Reroll-one, reroll-all, and relationship changes retain every color ID; preset
    changes retain IDs for stationary circles so existing DOM nodes can interpolate.
  - Reduced-motion CSS removes the color transition, while inline editing remains
    immediate so typed color previews do not lag.
  - Added regression coverage for palette and preset identity preservation and
    verified the rendered transitions in isolated Chromium.
- [x] **A-03 P0 — add release identity and license. ✅**
  - Add the actual MIT `LICENSE` file.
  - Choose a SemVer prerelease and align `package.json`, docs, and changelog.
  - Local candidate identity is `0.24.0-alpha.1`; Vite injects the package version into
    the About page and changelog so the displayed value stays aligned.
- [x] **A-04 P0 — replace or remove dead external actions. ✅**
  - Replace `https://github.com/your-repo/issues` with the real issue tracker.
  - Give About-page feature-request and donation controls real destinations or
    remove them.
  - Export fallback and About requests now open the repository's real new-issue
    route; source, star, and MIT license actions point to verified GitHub pages.
  - Donation copy was removed until a suitable support platform is selected.
- [x] **A-05 P0 — triage dependencies. ✅**
  - Re-run `npm audit` and `npm audit --omit=dev`.
  - Patch production findings without breaking the build.
  - Document accepted findings with package, advisory, exposure, and revisit date.
  - Updated Vite within major 7 and Vitest/UI/coverage within major 4, then
    refreshed vulnerable transitive packages within their declared ranges.
  - Both full and production-only audits report zero findings; no advisories are
    accepted or deferred.
- [x] **A-06 P0 — make public claims match observed behavior. ✅**
  - Replace “works offline” with “runs in your browser” until beta offline gates pass.
  - Correct the share-link delimiter example.
  - Replace “unlimited storage” with “no app-level save limit; browser storage applies.”
  - Fix remaining uppercase UI copy covered by the lowercase convention.
  - About now states that offline startup is not guaranteed and that browser
    storage limits apply; the landing comparison was later removed in #19.
  - Share documentation now matches the encoder's hyphen-separated colors and
    lock values.
  - Documentation, shortcut, export, dialog, and preview-control labels follow
    the lowercase convention; code output and preview artwork keep intentional case.
- [x] **A-08 P1 — refresh the About page. ✅**
  - Rework the content and visual hierarchy around what PalettePort does, who it
    is for, the desktop-only alpha scope, browser-local storage, and project
    attribution.
  - Keep the injected release version and license details accurate, and
    coordinate link and claim fixes with A-04 and A-06 instead of duplicating
    conflicting copy.
  - Keep all user-visible prose lowercase and verify every external action,
    keyboard navigation, focus behavior, and layout at supported desktop zooms.
  - Replaced the sales-style feature wall and competitor scorecard with a focused
    purpose, capability, data/limits, alpha-scope, and project-link structure.
  - Split About into its own component while preserving lazy Help/About loading.
  - Verified link destinations, tab order, focus containment, reduced-motion
    treatment, and no horizontal overflow at 100%, 125%, 150%, and 200% zoom equivalents.
- [x] **A-09 P1 — redesign the Help page from the ground up. ✅**
  - Audit the existing information architecture, navigation, demos, and copy
    against the tasks people actually need to complete.
  - Replace the current Help experience with a clearer structure and interaction
    model rather than incrementally restyling the existing two-column browser.
  - Rewrite the content in concise lowercase prose, preserve complete shortcut
    and feature coverage, and make navigation fully keyboard and screen-reader
    accessible.
  - Keep Help lazy-loaded and out of the closed-overlay DOM so the redesign does
    not regress the startup and DOM budgets established by A-12 and B-01.
  - Validate the new experience with task-based desktop usability, focus, zoom,
    and reduced-motion smoke tests.
  - Replaced the narrow two-column browser with a responsive manual layout that
    uses a persistent page index, a wide reading surface, and a contextual rail
    for page sections, shortcuts, and related pages.
  - Added fuzzy help search across page titles, descriptions, feature synonyms,
    and keyboard shortcuts, with keyboard selection and direct page navigation.
  - Expanded help search intent mapping across every page with workflow phrases,
    creative-app names, file formats, acronyms, alternate spellings, and typo-tolerant routing.
    Exact aliases now rank ahead of incidental prose, and table-driven regressions cover
    representative tasks across the complete manual.
  - Help remains part of the lazy documentation chunk and the closed overlay
    remains outside the DOM. Verified the layout and interaction model at the
    supported desktop zoom equivalents with reduced motion enabled and disabled.
  - Magenta documentation accents use separate light, gray, and dark tokens so
    dark themes keep large surfaces low-luminance and reserve brighter pink for
    text, focus, and small active controls.

### Failure containment and constrained-device minimum

- [x] **A-10 P0 — add a desktop error boundary. ✅**
  - Preserve a readable recovery screen instead of a blank app.
  - Provide reload/reset guidance without deleting local data automatically.
  - Add a regression test for the fallback path.
  - Added a root-level class error boundary with retry and reload actions, a local-data safety note, and a development-only `?test-error-boundary=1` trigger for manual review.
  - Added regression coverage for fallback rendering, retry data preservation, and delegated reload behavior.
- [x] **A-11 P0 — respect reduced-motion preferences. ✅**
  - Configure Framer Motion to respect the user preference.
  - Add CSS reduction for nonessential transitions and animations.
  - Test add, delete, reroll, view changes, docs, and dialogs with reduction enabled.
  - Added `MotionConfig reducedMotion="user"`, a shared preference hook, CSS
    reduction utilities, and immediate reduced-motion paths across palette,
    theme, CVD, panel, overlay, and dialog interactions.
  - Added hook regressions and completed manual QA for core actions,
    documentation, dialogs, theme changes, and reduced-motion state changes.
- [x] **A-12 P0 — remove the worst startup-only work. ✅**
  - Dynamically import and conditionally mount `DocsOverlay`.
  - Dynamically import `PalettePreviewOverlay` so Recharts/D3 leave the initial chunk.
  - Keep the closed documentation subtree out of the DOM.
  - Record before/after gzip size, initial transfer, and DOM count.
  - Lazy imports and conditional mounts reduced initial JavaScript from 386.40 KB
    to 252.49 KB gzip and estimated initial transfer from 474.4 KB to 341.3 KB.
  - The populated DOM fell from 1,266 to 731 elements and the closed documentation
    subtree from 535 elements to zero; modal semantics and focus restoration remain intact.
- [x] **A-13 P0 — cover and fix image-extraction correctness. ✅**
  - Extract quantization into a directly testable module.
  - Activate the stale extraction tests, including transparency and determinism.
  - Deduplicate centroids and handle requests larger than the distinct-color count.
  - Worker migration is a beta performance task unless the alpha implementation
    remains visibly blocking in the 6x CPU check.
  - Implemented a deterministic, weighted k-means helper that ignores transparent
    pixels, returns unique colors, and caps output at the distinct-color count.
  - Activated 29 pixel-level tests, including the canvas sampling bridge and
    duplicate-centroid repair; extraction now has 100% line coverage.

### ✅ Historical alpha verification · 0.22.0-alpha.1 only

- [x] **A-14 P0 — cut and verify an alpha candidate. ✅**
  - The [alpha verification record](reports/a-14-alpha-verification.html) covers
    the earlier build, desktop workflows, focus, announcements and known limits.
    Recheck the beta candidate independently, including native picker behavior
    and actual screen-reader output.

## Public beta gate

- [x] **B-01 P0 — finish startup code splitting.** ✅
  - Dialogs, secondary views, contrast details and naming data now load on demand.
  - Split gradient preview/export, image export, extraction, save/open, and other
    infrequently opened surfaces.
  - Defer or worker-load the color-name database.
  - Meet < 175 KB gzip initial JavaScript and < 275 KB initial transfer.
- [x] **B-02 P0 — add an accessible pre-React app shell.** ✅
  - The inline status shell yielded first content at 1.11 s and enabled workspace controls at 4.93 s in one 400 Kbps, 6× CPU sample.
  - Inline only the minimal HTML/CSS needed for a useful loading state.
  - Avoid duplicate screen-reader announcements when React mounts.
  - On 400 Kbps + 6x CPU: useful content < 1.5 s and core interactive < 5 s.
- [x] **B-03 P0 — remove startup layout instability.** ✅
  - Shared palettes initialize synchronously. Closed hints and history skip their lists. Core fonts use optional display.
  - Decode share-link state before the first palette render.
  - Disable the initial hydrated-palette layout spring.
  - Avoid eagerly rendering the 159-node keyboard reference.
  - Add metric-adjusted fallbacks or use `font-display: optional` where appropriate.
  - Meet CLS < 0.05 and initial DOM < 700.
- [x] **B-04 P0 — implement reliable offline startup.** ✅
  - Postbuild emits a versioned worker. The browser check exercises an offline restart and a warm reload.
  - Add a versioned service worker scoped to the deployed app path.
  - Precache the shell, hashed core assets, favicon, and core fonts.
  - Add SPA navigation fallback, old-cache cleanup, and documented update behavior.
  - Automate cold-offline and warm-offline Chromium tests.
  - Restore offline copy only after both tests pass.
- [x] **B-05 P0 — move extraction off the main thread.** ✅
  - The worker decodes transferred bytes, resizes, samples and clusters using an offscreen canvas.
  - Run sampling and k-means in a Web Worker using transferable buffers.
  - Preserve accessible progress, cancellation, and failure states.
  - Keep the longest extraction task below 50 ms at 6x CPU.
- [x] **B-06 P0 — enforce performance budgets in CI.** ✅
  - Both workflows invoke the browser gate for blank and populated routes, first and returning visits, and offline behavior.
  - Fail on initial gzip JS >= 175 KB or initial transfer >= 275 KB.
  - Pin Chromium and sample slow-4G + 4x CPU runs multiple times.
  - Require LCP < 2.5 s, CLS < 0.05, and blocking time < 200 ms.
  - Run cold/warm offline checks in the same gate.
- [x] **B-07 P1 — retire shipped-feature test debt.** ✅
  - Activated 38 cases for the shipped behavior. Four future gradient cases remain.
  - Raise critical helper/hook coverage to >= 85% lines; keep `useHistory` >= 90%.
- [x] **B-08 P1 — pin the supported Node version.** ✅
  - Development and both workflows use Node 24.24.0 from .nvmrc.
  - Align local development and CI instead of relying on Node 24 locally and 20 in CI.
- [ ] **B-09 P1 — verify native desktop zoom.**
  - Repeat #34 at actual browser zoom of 100%, 125%, 150% and 200%.
    Record browser, OS, viewport, font fallback and any clipping or blocked actions.
    WebKit automation alone does not establish Safari support.
- [ ] **B-10 P1 — close alpha feedback and recovery risks.**
  - #29 triaged an issue snapshot and local bug log. Human feedback is still pending.
    Collect and classify reports by correctness, data loss, accessibility, performance
    and UX. Resolve or explicitly defer every P0/P1 before beta.
  - Retest library repair with #30 and #35, including keyboard routing and focus.
    Verify spoken feedback and navigation with real assistive technology.
- [x] **B-10a P0 — keep repeated keyboard redo synchronized with the palette. ✅**
  - Hold <kbd>z</kbd> to undo through varying palette sizes, then hold
    <kbd>shift</kbd>+<kbd>z</kbd> to redo to a blank final entry. The cursor
    reached 96/96 while interrupted exits left earlier colors visible.
  - Version 2 history keeps colors and IDs together and migrates older records.
    Locks follow IDs. Only history navigation that changes ordered IDs resets
    the layout group. Preserve animation continuity for ordinary edits and
    same-order navigation. Keep the 96-entry and rendered regressions.
- [ ] **B-11 P0 — verify integrated public claims.**
  - Formerly A-07. Check the ten-color limit in descriptions and social metadata
    after #32 lands. Resolve the “free forever” artwork wording with the owner.
    The comparison page was removed in #19. Recheck dated first-party evidence
    before reusing claims. Record prices, quotas, plan limits, URLs and dates.
    Preserve unknowns.
- [ ] **B-12 P0 — verify the combined candidate.**
  - Record the integrated SHA, clean checks, hosted CI, timed startup budgets,
    storage failures, extraction and offline restart. Recheck the branch scenarios
    in [TESTING.md](TESTING.md) and record any skipped checks.

## v1 gate

- [x] **V-01 P0 — stabilize the production address. ✅**
  - Complete DNS/base-path/canonical work for the selected URL.
  - Verify direct app, share, and offline navigation URLs.
  - `paletteport.app`, `www` redirection, root deployment, canonical metadata,
    direct app/share navigation are live and verified.
  - Offline navigation remains owned by B-04 and does not reopen the address decision.
- [ ] **V-02 P0 — finalize release metadata.**
  - Remove prerelease suffix; align package, changelog, Help/About, and tags.
  - Publish release notes with supported browsers and known non-goals.
- [ ] **V-03 P0 — close high-severity release issues.**
  - No open data-loss, correctness, accessibility, security, or constrained-device
    performance issue rated P0/P1.
- [ ] **V-04 P1 — verify repeat-visit caching.**
  - #32 observed 600-second caching on the public alpha. Pages lacks per-path
    header control. Reserve one-year immutable caching for hashed assets if supported. Keep HTML and worker scripts revalidating.
  - After an authorized deployment, verify repeat visits, optional fonts, worker
    activation and offline behavior on the real host.
- [ ] **V-05 P1 — run the complete release matrix.**
  - Clean and existing-storage profiles in isolated Chromium; use Helium only
    when the scenario genuinely requires personal-browser state.
  - Online, slow-4G, poor-network, warm-offline, and cold-offline.
  - Normal and reduced motion; keyboard-only and pointer input.
- [ ] **V-06 P1 — re-check external facts.**
  - Re-verify competitor plan claims and source dates.
  - Check every external link and every public privacy/storage/offline claim.

## Deferred beyond desktop v1

These items are recorded but do not block alpha, beta, or v1 unless explicitly
promoted into a release gate.

- Mobile UI/responsive redesign and real-device QA.
- Dynamic per-palette Open Graph images and Cloudflare bot rewriting.
- IndexedDB migration unless measured storage pressure justifies it.
- Radial/conic gradients and additional `.ggr` / `.grd` exports.
- Expanded preview role set, preview CSS-variable export, and gradient preview modes.
- Keyboard color reordering after a deliberate focus model is defined.
- Community accounts, backend, payments, moderation, and enterprise features.
- Select a support or donation platform before adding donation controls or copy.
- Landing-page redesign or analytics.
  - The static page and its comparison table were removed with the `/landing/`
    route in #19; any landing page must be redesigned before it returns.
  - Move competitive positioning to the landing page rather than About; rebuild
    any comparison only from the B-11 re-audit.
  - Keep any future landing page outside the app bundle.

## Release checklist template

Copy this block into the release issue and attach evidence rather than checking it
optimistically in this file.

- [ ] Scope and version are frozen.
- [ ] All milestone P0/P1 tasks are closed or explicitly deferred.
- [ ] Build, lint, tests, and coverage pass from a clean install.
- [ ] Isolated Chromium regression smoke passes for beta/v1; any required
      personal-session check passes in Helium.
- [ ] Accessibility and reduced-motion smoke passes.
- [ ] Performance and offline budgets pass for beta/v1.
- [ ] Dependency audit is reviewed.
- [ ] Public claims, links, license, changelog, and version agree.
- [ ] Rollback path and service-worker update behavior are documented.

## ✅ Sprint F — design systems

- [x] Build light and dark themes from semantic roles in palette preview.
  - The editor loads on demand. Drafts survive preview mode switches until close.
  - Six contrast checks per theme use raw ratios. Suggested button pairs come
    from palette colors. Black and white are available as role fallbacks.
  - Both themes export to scoped CSS or grouped JSON tokens separately from
    existing palette formats. Run `node scripts/design-system-check.mjs` against
    the default dev server to exercise editing and downloads in isolated Chromium.

## Maintenance rule

When a task lands, check it here only after its acceptance criteria and the
`AGENTS.md` completion checklist pass. Put measurements and investigation detail
in the relevant audit document, then update the baseline table here. New work must
be assigned to alpha, beta, v1, or deferred; unowned idea dumps do not belong in
this file.
