# Beta maintenance

## Scope

- Traced static and lazy imports from the application entry and checked the image extraction worker separately. Removed the unreachable Hero component. Kept the worker, its helper and the ambient Vite types.
- Checked dependency imports, build plugins, scripts and test configuration. Removed the optional Vitest UI and five transitive packages. Interactive Vitest UI users would need to install it separately. The CLI, watch mode and HTML coverage remain available. All direct runtime dependencies had consumers.
- Moved library actions, focus return and dialog props out of App into usePaletteLibrary. Open and Save still own error presentation. The hook tests cover metadata, locked selection, stale IDs, list refresh, removal and empty history.
- Gradient persistence now loads during initialization. A sync with unchanged links returns the same stops array, avoiding a redundant render and debounced storage write. Tests spy on storage reads and writes.
- No shortcuts, commands or help instructions changed. Coverage scope, thresholds and existing lint exceptions are unchanged.

## Animation profile

Run `npm run build` and `node scripts/profile-hints.mjs`. For the baseline, run the same script against the production output from 04746f2. The script opens isolated headless Chromium with five shared colors, waits for fonts and initial motion, and toggles shortcuts three times in each direction per motion setting. It samples CDP LayoutCount and animation frame callbacks for 450 ms after each keydown. It also checks toggle state, fade height and the motion preference. The first callback is a scheduling measurement, not a paint or INP measurement.

The original spacer and fixed fade both animated height. The spacer now changes once and the fade scales from its bottom edge. The original normal-motion run took 19–20 layouts per toggle, with a median of 19. Reduced motion took two. Maximum frame gaps were 18 ms in both modes. The first optimized run had median one layout in both modes and maximum gaps of 18 ms. This demonstrates less layout work. No sustained dropped frames were observed in the baseline. Timing is descriptive because the host was under concurrent load.

## Verification

Node 24.24.0, npm ci, production build including offline generation, lint with only the known CircleWipeOverlay dependency warning, and `npm run test:coverage -- --maxWorkers=2`. All 585 active tests passed with four TODOs. Coverage reached 90.28% statements, 83.66% branches, 92.35% functions and 91.38% lines. The new library hook reached 100% in each category.

The isolated Chromium dev smoke saved a named palette, reopened it with Load, checked locked colors and toggled shortcuts after the dialog closed. The production profile ran with normal and reduced motion. The coordinator is running the full timed browser suite on the combined branch to limit CPU contention.
