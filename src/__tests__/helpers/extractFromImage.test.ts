import { describe, expect, it } from 'vitest'
import {
  deduplicateCentroids,
  quantizeImagePixels,
  quantizeSampledPixels,
  sampleImagePixels,
  type RGB,
  type WeightedColor,
} from '@/helpers/extractFromImage'

type Rgba = [number, number, number, number]

function pixels(...values: Rgba[]): Uint8ClampedArray {
  return new Uint8ClampedArray(values.flat())
}

const DISTINCT_COLORS: Rgba[] = [
  [255, 0, 0, 255],
  [0, 255, 0, 255],
  [0, 0, 255, 255],
  [255, 255, 0, 255],
  [255, 0, 255, 255],
  [0, 255, 255, 255],
  [255, 255, 255, 255],
  [0, 0, 0, 255],
  [128, 64, 32, 255],
  [32, 64, 128, 255],
  [64, 128, 32, 255],
]

describe('sampleImagePixels', () => {
  it('samples every third complete rgba tuple by default', () => {
    const input = pixels(
      [1, 2, 3, 4],
      [5, 6, 7, 8],
      [9, 10, 11, 12],
      [13, 14, 15, 16],
      [17, 18, 19, 20],
      [21, 22, 23, 24],
      [25, 26, 27, 28],
    )

    expect(sampleImagePixels(input)).toEqual([
      1, 2, 3, 4,
      13, 14, 15, 16,
      25, 26, 27, 28,
    ])
  })

  it('preserves sampled alpha values for the quantizer cutoff', () => {
    const input = pixels(
      [255, 0, 0, 128],
      [1, 1, 1, 255],
      [2, 2, 2, 255],
      [0, 0, 255, 129],
    )

    expect(quantizeImagePixels(sampleImagePixels(input), 2)).toEqual(['#0000ff'])
  })

  it.each([
    { name: 'empty data', input: new Uint8ClampedArray(), stride: 3 },
    { name: 'incomplete rgba data', input: new Uint8ClampedArray([1, 2, 3]), stride: 3 },
    { name: 'zero stride', input: pixels([1, 2, 3, 255]), stride: 0 },
    { name: 'fractional stride below one', input: pixels([1, 2, 3, 255]), stride: 0.5 },
    { name: 'non-finite stride', input: pixels([1, 2, 3, 255]), stride: Number.NaN },
  ])('returns no samples for $name', ({ input, stride }) => {
    expect(sampleImagePixels(input, stride)).toEqual([])
  })
})

describe('worker sampling and stable cluster assignments', () => {
  it('matches explicit sampling for partial strides, alpha cutoffs and repeated colors', () => {
    const input = new Uint8ClampedArray(127 * 4)
    for (let i = 0; i < 127; i++) {
      input.set([i % 13, i % 17, i % 5, i % 4 === 0 ? 128 : 129], i * 4)
    }
    input.copyWithin(120 * 4, 0, 7 * 4)
    for (const length of [125, 126, 127]) {
      const pixels = input.subarray(0, length * 4)
      expect(quantizeSampledPixels(pixels)).toEqual(quantizeImagePixels(sampleImagePixels(pixels)))
    }
  })

  it('rescans at the exact movement bound so ties keep their original order', () => {
    const input = [0, 17, 24, 5, 7, 12, 8].flatMap(red => [red, 0, 0, 255])
    expect(quantizeImagePixels(input, 3)).toEqual(['#050000', '#0f0000', '#180000'])
  })

  it('allows both competing centers to move toward a change of assignment', () => {
    const input = [134, 223, 99, 42, 66].flatMap(red => [red, 0, 0, 255])
    expect(quantizeImagePixels(input, 2)).toEqual(['#450000', '#b30000'])
  })

  it('rounds movement up for diagonal shifts between iterations', () => {
    const input = [
      [27, 12, 1], [8, 29, 27], [14, 23, 16], [11, 11, 9], [25, 7, 2],
      [9, 24, 14], [17, 3, 29], [0, 14, 24], [3, 5, 24], [13, 24, 10],
      [0, 20, 25], [25, 7, 20], [0, 4, 19], [25, 26, 19],
    ].flatMap(rgb => [...rgb, 255])
    expect(quantizeImagePixels(input, 2)).toEqual(['#13110b', '#050d19'])
  })

  it('keeps weighted sums across reassignment and handles a single center', () => {
    const input = [0, 0, 0, 0, 50, 50, 51, 52, 60, 100].flatMap(red => [red, 0, 0, 255])
    expect(quantizeImagePixels(input, 1)).toEqual(['#240000'])
    expect(quantizeImagePixels(input, 2)).toEqual(['#3d0000', '#000000'])
  })

  it('rejects invalid strides before walking the buffer', () => {
    for (const stride of [0, -1, 0.5, NaN, Infinity]) {
      expect(quantizeImagePixels([0, 0, 0, 255], 1, stride)).toEqual([])
    }
  })
})

describe('deduplicateCentroids', () => {
  it('replaces a duplicate centroid with the most separated distinct source color', () => {
    const centroids: RGB[] = [[0, 0, 0], [0, 0, 0]]
    const colors: WeightedColor[] = [
      { color: [0, 0, 0], count: 3 },
      { color: [10, 10, 10], count: 2 },
      { color: [255, 255, 255], count: 1 },
    ]

    expect(deduplicateCentroids(centroids, colors, 2)).toEqual([
      [0, 0, 0],
      [255, 255, 255],
    ])
  })
})

describe('quantizeImagePixels', () => {
  it('returns the default 10 colors when enough distinct colors are available', () => {
    expect(quantizeImagePixels(pixels(...DISTINCT_COLORS))).toHaveLength(10)
  })

  it('returns the requested number of colors', () => {
    expect(quantizeImagePixels(pixels(...DISTINCT_COLORS), 4)).toHaveLength(4)
  })

  it('returns lowercase six-digit hex colors', () => {
    const result = quantizeImagePixels(pixels(...DISTINCT_COLORS), 4)

    for (const color of result) expect(color).toMatch(/^#[0-9a-f]{6}$/)
  })

  it.each([
    { name: 'red', rgba: [255, 0, 0, 255] as Rgba, expected: '#ff0000' },
    { name: 'white', rgba: [255, 255, 255, 255] as Rgba, expected: '#ffffff' },
    { name: 'black', rgba: [0, 0, 0, 255] as Rgba, expected: '#000000' },
  ])('extracts a solid $name image exactly', ({ rgba, expected }) => {
    expect(quantizeImagePixels(pixels(rgba), 10)).toEqual([expected])
  })

  it('handles a one-pixel image without crashing', () => {
    expect(quantizeImagePixels(pixels([12, 34, 56, 255]), 10)).toEqual(['#0c2238'])
  })

  it('caps the result at the distinct-color count and removes duplicate centroids', () => {
    const repeated = pixels(
      [255, 0, 0, 255],
      [255, 0, 0, 255],
      [0, 0, 255, 255],
      [0, 0, 255, 255],
    )

    const result = quantizeImagePixels(repeated, 10)

    expect(result).toHaveLength(2)
    expect(new Set(result).size).toBe(result.length)
    expect(result).toEqual(expect.arrayContaining(['#ff0000', '#0000ff']))
  })

  it('preserves seed and dominance tie order across the rgb cube', () => {
    const corners: Rgba[] = []
    for (const r of [0, 255]) {
      for (const g of [0, 255]) {
        for (const b of [0, 255]) corners.push([r, g, b, 255])
      }
    }
    expect(quantizeImagePixels(pixels(...corners), 4)).toEqual([
      '#bfbfbf', '#800000', '#0000ff', '#00ff00',
    ])
  })

  it('counts normalized duplicates without conflating adjacent channel bits', () => {
    expect(quantizeImagePixels([
      0, 1, 0, 255,
      1, 0, 0, 255,
      0, 0, 255, 255,
      -1, 0.49, 254.5, 129,
      1, 0, 0, Infinity,
    ])).toEqual(['#0000ff', '#000100', '#010000'])
  })

  it('is deterministic for the same pixel data', () => {
    const input = pixels(...DISTINCT_COLORS, ...DISTINCT_COLORS.slice().reverse())

    expect(quantizeImagePixels(input, 5)).toEqual(quantizeImagePixels(input, 5))
  })

  it('excludes fully transparent pixels from quantization', () => {
    const input = pixels(
      [0, 255, 0, 0],
      [0, 0, 255, 0],
      [255, 0, 0, 255],
    )

    expect(quantizeImagePixels(input, 10)).toEqual(['#ff0000'])
  })

  it('handles semi-transparent pixels without producing invalid output', () => {
    const result = quantizeImagePixels(pixels([12, 34, 56, 200]), 1)

    expect(result).toEqual(['#0c2238'])
  })

  it('excludes pixels at the alpha cutoff and includes pixels above it', () => {
    const input = pixels(
      [255, 0, 0, 128],
      [0, 0, 255, 129],
    )

    expect(quantizeImagePixels(input, 2)).toEqual(['#0000ff'])
  })

  it('returns an empty palette when every pixel is transparent', () => {
    expect(quantizeImagePixels(pixels([1, 2, 3, 0]), 5)).toEqual([])
  })

  it('ignores invalid pixels and clamps valid channels into the rgb range', () => {
    const input = [
      Number.NaN, 0, 0, 255,
      300, -5, 12, 255,
    ]

    expect(quantizeImagePixels(input, 5)).toEqual(['#ff000c'])
  })

  it('orders clusters by the number of source pixels they represent', () => {
    const input = pixels(
      [0, 0, 255, 255],
      [255, 0, 0, 255],
      [255, 0, 0, 255],
      [255, 0, 0, 255],
    )

    expect(quantizeImagePixels(input, 2)).toEqual(['#ff0000', '#0000ff'])
  })

  it.each([
    { name: 'empty data', input: new Uint8ClampedArray(), count: 5 },
    { name: 'incomplete rgba data', input: new Uint8ClampedArray([255, 0, 0]), count: 5 },
    { name: 'zero colors', input: pixels([255, 0, 0, 255]), count: 0 },
    { name: 'negative colors', input: pixels([255, 0, 0, 255]), count: -1 },
    { name: 'less than one color', input: pixels([255, 0, 0, 255]), count: 0.5 },
    { name: 'non-finite colors', input: pixels([255, 0, 0, 255]), count: Number.NaN },
  ])('returns an empty palette for $name', ({ input, count }) => {
    expect(quantizeImagePixels(input, count)).toEqual([])
  })
})
