# Native desktop zoom and assistive technology

On combined beta `5d64c1d`, all four native Chromium zoom settings passed the sample below. Screen reader testing remains open. No isolated screen reader was available, and no personal browser or system accessibility settings were used.

| Requested | chrome.tabs.getZoom | CSS viewport | Shortcuts, add, save and accessibility tree |
| --- | --- | --- | --- |
| 100% | 1 | 1280 × 800 | pass |
| 125% | 1.25 | 1024 × 640 | pass |
| 150% | 1.5 | 853 × 533 | pass |
| 200% | 2 | 640 × 400 | pass |

The run used Node 24.24.0, Playwright 1.66.1 and headless Chromium 161.0.8219.4 on the Vite dev server. A temporary extension called `chrome.tabs.setZoom` in a disposable profile with reduced motion and a fixed 1280 × 800 starting viewport. The check verifies the returned zoom, device pixel ratio and resulting viewport. Native Firefox, Safari, other display scales and the deployed build remain untested.

At each zoom the script opens five colors, checks shortcut panel bounds and horizontal overflow, moves focus from hide to the panel with Shift+Tab and presses End to reach the bottom. It closes shortcuts, clicks add and waits for a sixth color. From add, Tab reaches the toolbar save button and Enter opens its dialog. The check verifies dialog bounds and finds the name textbox, collection combobox and save button by role and exact name under the save palette dialog in Chromium’s accessibility tree. Tab and Shift+Tab each cycle through name, tags, collection, new, cancel, save and close in their respective directions. Escape restores focus to the toolbar save button. For that trigger and each dialog stop, the check requires keyboard focus, CSS visibility and a successful center-point hit test. This can miss partial clipping and subtle focus-ring issues. The bounds check allows one CSS pixel of rounding. These checks do not establish spoken output, complete keyboard navigation or conformance.

## Reproduce

In a disposable copy of the combined commit with this script copied into the same relative path, run `npm ci` and `npm run dev -- --host 127.0.0.1`. In another terminal there, use the printed loopback URL. Full Playwright Chromium is required for extensions.

```sh
export PLAYWRIGHT_BROWSERS_PATH="$(mktemp -d)"
npx playwright install chromium --no-shell
node scripts/sprint-a/zoom.mjs http://127.0.0.1:5173/
```

Discard the temporary browser directory after testing.

## Outstanding human verification

Use a disposable test machine with VoiceOver and Safari or NVDA and Firefox already configured. Record OS, reader and browser versions, commit, zoom, exact speech and focus destination for each step at 100% and 200%. Keep this gate open until observations are recorded.

1. Open a five-color palette and navigate by button. Verify the color and lock state are distinguishable, then activate edit and submit three hex digits. Listen for the error and confirm correction clears it.
2. Open the picker. Verify slider names and changing values are announced. Close it and check focus returns to its trigger.
3. Open save. Check dialog title and field label, cycle both ways through controls and check whether the reader's browse cursor reaches background controls. Escape should restore save.
4. Open shortcuts, reach the final group and dismiss. Verify closed shortcuts disappear from reader navigation. Record any missed or duplicate announcements and reproduction steps.
