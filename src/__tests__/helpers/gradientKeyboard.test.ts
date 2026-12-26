import { describe, expect, it } from 'vitest'
import { nextStopPosition } from '@/helpers/gradientGenerator'

describe('keyboard gradient stop placement', () => {
  it.each([
    [[], 50],
    [[100, 0], 50],
    [[0, 50, 100], 25],
    [[0, 20, 100], 60],
    [[98, 100], 48],
    [[0, 2], 52],
    [Array.from({ length: 51 }, (_, index) => index * 2), null],
  ] as const)('finds a free position for %j', (positions, expected) => {
    expect(nextStopPosition(positions.map(position => ({ position })))).toBe(expected)
  })
})
