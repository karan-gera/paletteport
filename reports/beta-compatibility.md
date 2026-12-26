# B-09 desktop compatibility

## Reproduce locally

Use the repository Node version and run these commands from the project root.

```sh
npm ci
npx playwright install chromium firefox webkit
npm run build
npm run test:compatibility
```

The suite serves the current production build on loopback. Rebuild after changing the app. It uses temporary browser contexts and exercises clipboard writes with a test share URL. Run in an isolated environment where replacing clipboard contents is safe. Downloads go to Playwright temporary storage. The existing Chromium startup and cold offline checks remain available through `npm run test:browser`.

## Reproduction

The local bug log describes lost horizontal margins during zoom. At 640 × 400 CSS pixels, open a five-color palette and press `/`. In Chromium the shortcut panel started at x = −236.625 and its outer groups were cut off. The page still reported a 640 px scroll width. Closing the panel revealed overlapping action buttons and the fixed view selector intercepted clicks intended for add color. The first-visit illustration and export list could also extend beyond short windows.

The shortcut groups now wrap within a viewport margin and scroll vertically. Narrow color cards place actions in two rows. The view selector uses the right gutter when space is limited. Welcome and palette export dialogs scroll within the window. The checks measure the actual panel and dialog bounds, test the action rectangles for intersections and click add color.

## Method and scope

Playwright 1.66.1 on macOS 26.6.2 arm64, Node 24.24.0. Each cell starts in a new headless context with reduced motion enabled. The CSS viewport is 1280 × 800 divided by the zoom factor and rounded to whole pixels. This tests desktop reflow with a fine pointer. Native browser zoom, device-pixel rounding, mobile layouts, branded Safari and assistive technology remain unverified.

- Dismiss welcome, add with the keyboard, open a five-color URL, toggle shortcuts, add with the pointer, undo and unlock the first restored color.
- Check share success after a real clipboard write. Chromium also reads back the full URL and lock mask. Other engines rely on the write promise. Verify the Adobe ASE download name and file signature.
- Inspect regular Fragment Mono and DM Serif Display faces. Firefox reported font-display timeouts during CPU contention even with HTTP 200 responses. When an optional face misses its display window the test logs the fallback and separately decodes the stylesheet source. This does not guarantee first-paint typography.
- Check zero swatch transition duration, cycle through four CVD modes and verify each SVG filter reference in computed CSS. Reload the same context and check the palette, last CVD setting and dismissed welcome. Switch through gradient, extract and palette views and check document width. Pixel-level filter accuracy and older storage schema migrations are outside this suite.
- At 200% only, serve the built service worker with a changed cache version and identical assets. Verify it waits for the active tab to close, clears the old cache and serves the palette after an offline reload. This covers a warm update on loopback. Cold startup and real deployments require separate checks.

## Local results

| Playwright engine | 100% · 1280×800 | 125% · 1024×640 | 150% · 853×533 | 200% · 640×400 |
| --- | --- | --- | --- | --- |
| Chromium 161.0.8219.4 | pass | pass | pass | pass |
| Firefox 162.0.1 | pass with fallback | pass with fallback | pass with fallback | pass with fallback |
| WebKit 27.2 | pass | pass | pass | pass |

All 12 cells passed the interaction and layout checks. Both regular fonts loaded in Chromium and WebKit. Firefox used optional fallback for both in every cell and successfully decoded both underlying files. All three worker update and warm offline tests passed.

Build and dev-server smoke passed. Lint exited successfully with the existing CircleWipeOverlay effect warning. Vitest with coverage and two workers passed 580 tests with four TODOs. Statements 90.02%, branches 83.58%, functions 91.93%, lines 91.16%. The coordinator handles the separate timed startup suite on the combined branch due to local CPU contention.

### Keyboard scrolling follow-up

A targeted dev-server run at 640 × 400 passed in Chromium, Firefox and WebKit. With the panel open, Shift+Tab from the hide button focuses the scroll region. End reaches the bottom and the complete general group fits inside the panel. Closing with `/` removes the region from the accessibility tree and leaves the container inert with no tab stop. The regression is part of the 200% compatibility case.

### Short-window dialogs and contrast

At 640 × 400 the populated Open dialog and gradient export now fit within 90% of the viewport height and scroll vertically. The compatibility suite saves a palette, checks Open and its top close control, loads the saved row, then checks gradient export, focuses the final PNG option and closes the dialog. Targeted dev-server checks passed in Chromium, Firefox and WebKit.

Shortcut group headings now use the same full-opacity muted foreground as the descriptions. The test compares their computed colors. For the neutral OKLCH theme tokens, relative luminance is lightness cubed. Calculated heading-to-card contrast is 7.44∶1 in light, 4.71∶1 in gray and 5.91∶1 in dark.

A separate integration run combined this revision with PR #29 at 7b0954d. All three engines passed the same checks plus a Save dialog bounds assertion at 640 × 400.

### Dialog measurement and restoration follow-up

A generic dialog query could match a full-screen loading indicator while the requested view was mounting. Checks now locate each dialog by accessible name, wait for fonts, animations and stable bounds on the same element, and report the measured geometry on failure. The one-pixel rounding tolerance is unchanged.

The library body keeps its minimum content height inside the scrolling dialog. The test adds a sixth color after saving five, clicks load, verifies all five original colors and locks in order, then checks sharing with the first color unlocked. At 640 × 400 it also verifies a solid two-pixel light-theme focus outline matching the foreground.

On the combined a905cc0 snapshot, WebKit also exposed persistent horizontal overflow in palette export (514 px of content in 510 px). Allowing long format descriptions to wrap removed the overflow. Targeted 640 × 400 workspace checks passed in all three engines with the changes applied to that snapshot using Vite with esbuild minification. Firefox measured the settled palette export dialog at x=64–576 and y=16–384. This follow-up excluded the separate offline checks and other viewport sizes.
