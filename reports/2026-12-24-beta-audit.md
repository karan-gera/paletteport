# PalettePort beta readiness audit · 2026-12-24

**Recommendation** — Prioritize save reliability and dependency patches before expanding the beta feature set.

Audited upstream main at `c3e7a5f` (0.23.0-alpha.1) from a clean archive with npm ci, Node 24.24.0 and npm 11.21.3. Local main at `1558231` has one unique roadmap commit and lacks 23 upstream commits. Preserve that commit when reconciling the branches. All source references below use the upstream revision.

## Fix first

1. **A failed save looks successful.** In isolated Chromium, add a color with A, open Save with S and press Enter. The control run persisted one palette. When Storage.setItem threw QuotaExceededError only for `color-palette:saved`, the dialog still closed, the key stayed absent and only the console reported failure. In `src/helpers/storage.ts:45–70`, write catches the error and savePalette returns the new object anyway. `src/App.tsx:562–564` closes unconditionally. Propagate the result, preserve the form and offer retry or export. Test the failure and successful retry. Check updates, deletes and collections that share the write pattern.
2. **Full or blocked storage prevents startup.** Simulating a quota exception on all writes or a SecurityError on localStorage access produced “workspace interrupted” on fresh production loads. Inspect `index.html`, `src/hooks/useTheme.ts:26`, `useUIPanels.ts:26` and `useViewNavigation.ts:32–37`. Make preferences best-effort, keep editing available in memory and disclose persistence failure. Test both conditions in a fresh browser context.
3. **Patch tooling dependencies.** npm audit --omit=dev reported critical Vite 7.3.6 and high source-map-js 1.2.1 through @tailwindcss/vite. The [Vite advisory](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) concerns network-exposed development servers. The [source-map-js advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) concerns source-map processing. Both enter the dependency tree through build tooling. This scan does not establish exposure on the static Pages deployment. Update to patched compatible versions and rerun both audits. Review moving the Tailwind Vite plugin to devDependencies for accurate classification.

The npm registry bulk advisory check returned matches for nine distinct locked package names, including [cross-spawn 7.0.6 on Windows](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), brace-expansion, minimatch, semver, @vitest/mocker, parse5, undici and the two above. These counts exclude inherited findings.

## Beta work

- **B-01 and B-06** — The production entry is 257.79 kB gzip against 175 kB. Remove at least 82.79 kB from initial JavaScript. Measure the color-name database, extraction, gradient and export imports first. Track all initial chunks together in CI. Docs and palette preview already load separately.
- **B-07** — The configured helper, hook and library coverage scope reached 88.91% lines and 81.70% branches. useHistory reached 97.05% lines. useViewNavigation, useColorEditing, useSwapMode and useCircleWipe each had zero covered lines. Start with storage fallback tests for useViewNavigation. The 42 TODO cases comprise 15 collections, 12 session history, 11 visualization and four future gradient cases. Correct the backlog count of 50 stale cases to 38.
- **B-08** — Align the Node 20 workflows with a pinned local runtime. Recheck the animation test on the chosen version under CI load.
- **B-02 through B-05** — The root HTML is empty before React mounts. Add an accessible loading state, measure shared-link layout shifts, then address offline startup and extraction responsiveness. Offline, throttled performance, zoom and screen-reader testing remain outside this audit.

## Verification

Both revisions built successfully. Lint reported only the known CircleWipeOverlay dependency warning. Local npm test passed 506 tests with 42 TODOs. On upstream, npm run test:coverage twice hit the default five-second timeout at `src/__tests__/components/AnimatedPaletteContainer.test.tsx:41` during concurrent work. With `npm run test:coverage -- --maxWorkers=3 --testTimeout=20000`, all 527 active tests passed and coverage cleared the configured thresholds. The retry changed two variables, so it does not isolate the cause. Profile the test before changing global timeouts.

The full npm audit command was stopped after three minutes without a final inherited-dependency summary. The registry check used the package names and versions in package-lock.json.
