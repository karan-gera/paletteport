import { describe, expect, it } from 'vitest'
import { checkPairs, suggestPairs } from '@/helpers/designPairs'

const black = '#000000'
const white = '#ffffff'

describe('suggestPairs', () => {
  it('ranks both orientations by contrast, keeping palette order within each pair', () => {
    const blue = '#0000ff'
    const colors = Object.freeze([blue, white, black])
    expect(suggestPairs(colors)).toEqual([
      { foreground: white, background: black, ratio: 21 },
      { foreground: black, background: white, ratio: 21 },
      { foreground: blue, background: white, ratio: expect.closeTo(8.59) },
      { foreground: white, background: blue, ratio: expect.closeTo(8.59) },
    ])
  })

  it('ignores invalid colors and merges case variants before pairing', () => {
    expect(suggestPairs(['#FFFFFF', white, '#00000000', '#000', 'red', '000000']))
      .toEqual(suggestPairs([white, black]))
  })

  it('does not round up a 4.496 ratio or offer fallback colors', () => {
    expect(suggestPairs([white, '#777773'])).toEqual([])
    expect(suggestPairs([white, '#767676'])).toHaveLength(2)
    expect(suggestPairs([black])).toEqual([])
    expect(suggestPairs([])).toEqual([])
  })
})

describe('checkPairs', () => {
  it('reports actual role contrasts including failures, with separate text and component minima', () => {
    const roles = {
      background: white, surface: black, text: '#777773',
      primary: white, onPrimary: white, border: '#808080',
    }
    expect(checkPairs(roles)).toEqual([
      { foreground: 'text', background: 'background', minimum: 4.5, ratio: expect.closeTo(4.496, 3) },
      { foreground: 'text', background: 'surface', minimum: 4.5, ratio: expect.closeTo(4.67) },
      { foreground: 'onPrimary', background: 'primary', minimum: 4.5, ratio: 1 },
      { foreground: 'border', background: 'surface', minimum: 3, ratio: expect.closeTo(5.32) },
      { foreground: 'border', background: 'background', minimum: 3, ratio: expect.closeTo(3.95) },
      { foreground: 'primary', background: 'surface', minimum: 3, ratio: 21 },
    ])
  })
})
