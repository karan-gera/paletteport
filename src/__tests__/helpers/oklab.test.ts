import { describe, expect, it } from 'vitest'
import { hexToOklab, hexToOklch, oklchToHex } from '@/helpers/colorTheory'

describe('perceptual color conversions', () => {
  it('maps red to the reference oklab coordinates', () => {
    const { L, a, b } = hexToOklab('#ff0000')
    expect(L).toBeCloseTo(0.62796, 4)
    expect(a).toBeCloseTo(0.22486, 4)
    expect(b).toBeCloseTo(0.12585, 4)
  })

  it.each(['#000000', '#ffffff', '#808080', '#336699', '#ff00aa', '#00ff00'])(
    'round trips %s through the picker',
    hex => expect(oklchToHex(hexToOklch(hex))).toBe(hex),
  )

  it('uses zero hue for neutral colors and wraps negative angles', () => {
    expect(hexToOklch('#808080').h).toBe(0)
    expect(hexToOklch('#0000ff').h).toBeCloseTo(264.05, 1)
  })
})
