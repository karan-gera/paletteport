# Image extraction performance

The worker samples a resized image, groups identical colors, then seeds and runs weighted k-means. On three synthetic inputs, the final implementation reduced median sampling and quantization time by about 41% for noise, 60–62% for a ramp and 77–80% for flat artwork. These are warm worker timings. They exclude startup, decoding, resizing, messaging and rendering.

## Reproduce

After `npm ci` and `npx playwright install chromium`, run from the repository root.

```sh
baseline=$(mktemp)
git show f33a462:src/helpers/extractFromImage.ts > "$baseline"
node scripts/benchmark-extraction.mjs "$baseline"
node scripts/benchmark-extraction.mjs
rm "$baseline"
```

Compare ordered palettes as well as timings. Each invocation transpiles the helper to ES2022 and starts a fresh headless Chromium worker. The inputs are 150 × 150 opaque pixels with deterministic noise, a two-axis ramp and four repeating colors. Each uses the worker's default stride of three (7,500 samples) and requests ten colors. After one output check and ten warmups, each sample averages three calls (20 for flat artwork). Results are the median of 31 batch averages in milliseconds. The script also prints the 95th percentile of batch averages, which does not measure individual interaction latency.

## Experiments

Apple M4 Max, Node 24.24.0, Chromium 161.0.8219.4. Each cell shows a forward pass and a second pass in reverse variant order. Ordered palettes matched the baseline throughout.

| Variant | Noise | Ramp | Flat |
| --- | ---: | ---: | ---: |
| f33a462 | 15.93 / 17.23 | 10.03 / 11.00 | 0.590 / 0.610 |
| Scan every seed in a loop | 11.60 / 12.33 | 5.93 / 5.93 | 0.600 / 0.620 |
| Track nearest seed incrementally | 10.77 / 11.17 | 5.10 / 5.33 | 0.580 / 0.610 |
| Add packed RGB histogram keys | 10.30 / 10.50 | 4.57 / 4.73 | 0.165 / 0.165 |
| Also allocate RGB tuples only for new keys | 9.37 / 9.83 | 4.00 / 4.20 | 0.120 / 0.140 |

The simple loop removed temporary arrays but still rescanned earlier seeds. We discarded that variant in favor of comparing each color only with the latest seed and retaining the minimum. For ten seeds this cuts comparisons per distinct color from 45 to 9. Traversal and tie rules stay unchanged. Squared RGB distances fit in 32 bits (maximum 195,075). The temporary array costs four bytes per distinct color, up to 30,000 bytes at this sample size.

Packing three rounded, clamped bytes into an integer avoids string creation. Explicit finite checks and scalar normalization also eliminate per-pixel scratch arrays. The production extraction worker grew from 2,857 to 3,071 bytes before compression. The changes stay in the worker and leave sampling quality, iteration limits and performance budgets intact. Timings vary with system load and are diagnostic only.

## Reusing stable assignments against 969abf6

For the next comparison, run the commands above with `969abf6` as the baseline. Use the updated benchmark for both inputs so each uses its own worker sampling path. Repeat in reverse order. Warm Chromium 161.0.8219.4 worker medians on the M4 Max, in milliseconds per call, were:

| Input | Baseline first | Change second | Change first | Baseline second |
| --- | ---: | ---: | ---: | ---: |
| Noise | 4.87 | 4.37 | 4.17 | 5.17 |
| Ramp | 2.13 | 1.63 | 1.73 | 2.17 |
| Flat | 0.070 | 0.040 | 0.035 | 0.070 |

Every ordered palette matched. A separate one-off check of the production workers included message overhead. In two runs with reversed worker order, median noise times fell from 5.4 to 4.5 ms and 6.1 to 4.4 ms. Ramp times fell from 2.2 to 1.8 ms and 2.5 to 1.9 ms. Flat art rounded to 0.1 ms on both. These timings exclude image decode and resize.

The worker counts every third pixel directly, avoiding an intermediate 30,000-number array. Two 32-bit arrays use up to 60,000 bytes for 7,500 distinct samples. The minified worker grew from 3,071 to 3,243 bytes.

Each center can move by at most the largest shift in an iteration. The gap between the nearest and next nearest distances can therefore shrink by at most twice that shift. We round the gap down and the movement up, and rescan on equality to preserve tie order. Weighted sums change only when a color switches groups. Seeds, sample positions, rounding, convergence and the iteration limit are unchanged.
