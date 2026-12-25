# Beta accessibility audit

Tested the desktop workspace in isolated Chromium using a temporary Playwright context and an incognito T3 preview. No personal profiles or OS settings were used. Run `npm run dev`, then `node scripts/accessibility-check.mjs http://localhost:5173/` with the actual local URL. The script uses the dev server so it can delay the contrast module by name.

## Confirmed barriers and checks

- Space on a focused button could add a color. Menu typeahead and dialog keys could invoke workspace shortcuts. Native activation, composition and nested controls now take priority. The pending dialog still accepts Escape.
- Leaving the hex field removed the surrounding edit controls. Tab and Shift+Tab now reach the picker, cancel and save. Invalid input exposes an alert and an invalid state. Chromium exposed hue, saturation and lightness as named sliders. Escape returned to the trigger and saving returned to edit.
- Variations left invisible palette buttons in the tab order and exposed unnamed swatches. The palette is now inert while variations are open. The browser accessibility tree omitted lock buttons, Tab reached a labeled variation and Escape restored the source control.
- The preview trapped forward and backward Tab for 15 presses each and restored focus on Escape. Headline and subtitle now have keyboard activation. Escape from the headline exited inline editing while keeping preview open.
- Gradient handles required pointer dragging and the remove button was excluded from Tab. Enter on the bar added a stop at 50%, Right moved it to 51%, Escape returned from its picker, and keyboard removal restored the two original stops.
- Image browsing had a visually hidden tab stop and swatches relied on mousedown. Space opened the file chooser and toggled the pressed state of an extracted swatch. Reduced motion disables the loading pulse.
- The contrast panel scrolled before lazy results arrived. With a 900 ms module delay, the page reached the bottom in both reduced motion (1440 × 900) and normal motion (1200 × 720, five colors, zero pixels remaining). Restored panels skip scrolling. Inactive content is inert and the pairwise table exposes hex row and column headers.
- Low-contrast ratios used the very color being tested. Only the sample letters now use that color. The numbers and grades use contrasting black or white. The gray workspace's secondary text was approximately 3.1:1. Chromium sRGB samples for secondary text on workspace backgrounds measured 7.02:1 light, 4.76:1 gray and 6.27:1 dark. These samples do not cover every state or user-selected preview color.
- The focused edit button had a solid outline. The swatch transition duration was zero with reduced motion emulated. The share action updated the polite status region. Default save and empty open dialogs had named buttons and fields, kept focus during Tab and Shift+Tab, and returned focus to their toolbar triggers after Escape. No save or open changes were needed for these paths.

## Limits

Accessibility tree inspection, focus checks and live-region DOM updates cannot establish spoken output, announcement timing or virtual-cursor navigation. No isolated screen reader was available. VoiceOver, NVDA and other real assistive technology remain unverified. This is a sampled audit, not a conformance certification. The coordinator owns combined timing checks and shared documentation.

## Review regression

After submitting three hex digits, moving a slider produced six valid digits while the alert and invalid state persisted. The focused regression failed before the fix and passed afterward. It checks that both a slider change and a simulated successful EyeDropper result clear the alert and invalid state directly, without typing a correction. The isolated rerun used the available Chromium headless shell 1259. No system sampling session was opened.

## Preview alignment regression

Run `node scripts/preview-accessibility-check.mjs http://localhost:5173/` against the dev server. At 1440 × 900 with a dark palette in the light theme, the hero headline started at 511 px before the fix. Afterward, headline and subtitle text started at 80/80 px in hero, 64/64 px in editorial and 64/32 px in poster. The test checks field positions during editing and the black and white focus rings on both controls.
