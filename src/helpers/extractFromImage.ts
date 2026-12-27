export type RGB = [number, number, number]

export type WeightedColor = {
  color: RGB
  count: number
}

const DEFAULT_COLOR_COUNT = 10
const DEFAULT_PIXEL_STRIDE = 3
const MIN_INCLUDED_ALPHA = 128
const MAX_ITERATIONS = 20

function distanceSquared(a: RGB, b: RGB): number {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
}

function colorKey([r, g, b]: RGB): string {
  return `${r},${g},${b}`
}

function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}

export function sampleImagePixels(
  pixelData: ArrayLike<number>,
  pixelStride = DEFAULT_PIXEL_STRIDE,
): number[] {
  const normalizedPixelStride = Math.floor(pixelStride)
  if (
    pixelData.length === 0
    || pixelData.length % 4 !== 0
    || !Number.isFinite(pixelStride)
    || normalizedPixelStride <= 0
  ) return []

  const sampledPixels: number[] = []
  for (let i = 0; i < pixelData.length; i += 4 * normalizedPixelStride) {
    sampledPixels.push(pixelData[i], pixelData[i + 1], pixelData[i + 2], pixelData[i + 3])
  }
  return sampledPixels
}

function collectOpaqueColors(pixelData: ArrayLike<number>, stride: number): WeightedColor[] {
  const colors = new Map<number, WeightedColor>()

  for (let i = 0; i < pixelData.length; i += stride) {
    const red = pixelData[i]
    const green = pixelData[i + 1]
    const blue = pixelData[i + 2]
    const alpha = pixelData[i + 3]

    if (alpha <= MIN_INCLUDED_ALPHA || !Number.isFinite(alpha)
      || !Number.isFinite(red) || !Number.isFinite(green) || !Number.isFinite(blue)) continue

    const r = Math.round(Math.max(0, Math.min(255, red)))
    const g = Math.round(Math.max(0, Math.min(255, green)))
    const b = Math.round(Math.max(0, Math.min(255, blue)))
    const key = (r << 16) | (g << 8) | b
    const existing = colors.get(key)

    if (existing) existing.count++
    else colors.set(key, { color: [r, g, b], count: 1 })
  }

  return [...colors.values()]
}

function chooseInitialCentroids(colors: WeightedColor[], count: number): RGB[] {
  let mostFrequent = colors[0]
  for (const candidate of colors.slice(1)) {
    if (candidate.count > mostFrequent.count) mostFrequent = candidate
  }

  const centroids: RGB[] = [[...mostFrequent.color]]

  // Each new seed can only decrease a color's distance to its nearest seed.
  const nearest = new Uint32Array(colors.length).fill(0xffffffff)
  while (centroids.length < count) {
    let bestColor: WeightedColor | null = null
    let bestDistance = -1

    const latest = centroids[centroids.length - 1]
    for (let i = 0; i < colors.length; i++) {
      const candidate = colors[i]
      const nearestDistance = Math.min(nearest[i], distanceSquared(candidate.color, latest))
      nearest[i] = nearestDistance

      if (
        nearestDistance > bestDistance
        || (nearestDistance === bestDistance && bestColor !== null && candidate.count > bestColor.count)
      ) {
        bestColor = candidate
        bestDistance = nearestDistance
      }
    }

    if (!bestColor || bestDistance <= 0) break
    centroids.push([...bestColor.color])
  }

  return centroids
}

function runKMeans(colors: WeightedColor[], count: number): RGB[] {
  let centroids = chooseInitialCentroids(colors, count)

  // The nearest and runner-up distances can each change by at most the
  // largest movement of any center. Skip a sample until that gap can close.
  const stableUntil = new Uint32Array(colors.length)
  const assignments = new Uint32Array(colors.length)
  const sums: RGB[] = Array.from({ length: centroids.length }, () => [0, 0, 0])
  const counts = new Array<number>(centroids.length).fill(0)
  let travel = 0

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    for (let k = 0; k < colors.length; k++) {
      if (travel < stableUntil[k]) continue

      const { color, count: frequency } = colors[k]
      let nearestIndex = 0
      let nearestDistance = Infinity
      let second = Infinity
      for (let i = 0; i < centroids.length; i++) {
        const distance = distanceSquared(color, centroids[i])
        if (distance < nearestDistance) {
          second = nearestDistance
          nearestIndex = i
          nearestDistance = distance
        } else if (distance < second) second = distance
      }

      // Round conservatively and rescan ties in original order.
      if (centroids.length > 1) {
        stableUntil[k] = travel + Math.floor(Math.sqrt(second) - Math.sqrt(nearestDistance))
      }
      if (iteration > 0) {
        const previous = assignments[k]
        if (previous === nearestIndex) continue
        sums[previous][0] -= color[0] * frequency
        sums[previous][1] -= color[1] * frequency
        sums[previous][2] -= color[2] * frequency
        counts[previous] -= frequency
      }
      assignments[k] = nearestIndex
      sums[nearestIndex][0] += color[0] * frequency
      sums[nearestIndex][1] += color[1] * frequency
      sums[nearestIndex][2] += color[2] * frequency
      counts[nearestIndex] += frequency
    }

    let maxMove = 0
    const nextCentroids = centroids.map((centroid, i): RGB => {
      if (counts[i] === 0) return centroid

      const next: RGB = [
        Math.round(sums[i][0] / counts[i]),
        Math.round(sums[i][1] / counts[i]),
        Math.round(sums[i][2] / counts[i]),
      ]
      maxMove = Math.max(maxMove, distanceSquared(next, centroid))
      return next
    })

    centroids = nextCentroids
    if (!maxMove) break
    travel += 2 * Math.ceil(Math.sqrt(maxMove))
  }

  return centroids
}

export function deduplicateCentroids(
  centroids: RGB[],
  colors: WeightedColor[],
  count: number,
): RGB[] {
  const palette = [...new Map(centroids.map(color => [colorKey(color), color])).values()]
  const paletteKeys = new Set(palette.map(colorKey))

  while (palette.length < count) {
    let bestColor: WeightedColor | null = null
    let bestDistance = -1

    for (const candidate of colors) {
      if (paletteKeys.has(colorKey(candidate.color))) continue
      const nearestDistance = Math.min(
        ...palette.map(color => distanceSquared(candidate.color, color)),
      )

      if (
        nearestDistance > bestDistance
        || (nearestDistance === bestDistance && bestColor !== null && candidate.count > bestColor.count)
      ) {
        bestColor = candidate
        bestDistance = nearestDistance
      }
    }

    if (!bestColor) break
    palette.push([...bestColor.color])
    paletteKeys.add(colorKey(bestColor.color))
  }

  return palette
}

function sortByDominance(palette: RGB[], colors: WeightedColor[]): RGB[] {
  const clusterCounts = new Array<number>(palette.length).fill(0)

  for (const { color, count } of colors) {
    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY

    for (let i = 0; i < palette.length; i++) {
      const distance = distanceSquared(color, palette[i])
      if (distance < nearestDistance) {
        nearestIndex = i
        nearestDistance = distance
      }
    }
    clusterCounts[nearestIndex] += count
  }

  return palette
    .map((color, index) => ({ color, index, count: clusterCounts[index] }))
    .sort((a, b) => b.count - a.count || a.index - b.index)
    .map(({ color }) => color)
}

export function quantizeImagePixels(
  pixelData: ArrayLike<number>,
  requestedColorCount = DEFAULT_COLOR_COUNT,
  pixelStride = 1,
): string[] {
  const normalizedColorCount = Math.floor(requestedColorCount)
  if (
    pixelData.length === 0
    || pixelData.length % 4 !== 0
    || !Number.isFinite(requestedColorCount)
    || normalizedColorCount <= 0
    || !Number.isFinite(pixelStride) || pixelStride < 1
  ) return []

  const colors = collectOpaqueColors(pixelData, 4 * Math.floor(pixelStride))
  if (colors.length === 0) return []

  const colorCount = Math.min(normalizedColorCount, colors.length)
  const centroids = runKMeans(colors, colorCount)
  const palette = deduplicateCentroids(centroids, colors, colorCount)

  return sortByDominance(palette, colors).map(rgbToHex)
}

// Sample directly into the histogram instead of copying every third RGBA tuple.
export function quantizeSampledPixels(pixels: Uint8ClampedArray): string[] {
  return quantizeImagePixels(pixels, DEFAULT_COLOR_COUNT, DEFAULT_PIXEL_STRIDE)
}
