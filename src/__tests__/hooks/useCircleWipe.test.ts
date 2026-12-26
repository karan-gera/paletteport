import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { calculateMaxRadius, useCircleWipe } from '@/hooks/useCircleWipe'

describe('useCircleWipe', () => {
  it('completes only the latest transition and returns to idle', () => {
    const { result } = renderHook(useCircleWipe)
    const superseded = vi.fn()
    const complete = vi.fn()
    expect(result.current.wipeState).toBeNull()
    act(() => result.current.startWipe({ x: 0, y: 0 }, 'none', superseded))
    const origin = { x: 32, y: 64 }
    act(() => result.current.startWipe(origin, 'grayscale(1)', complete))
    expect(result.current.wipeState).toMatchObject({
      origin, targetFilter: 'grayscale(1)', isAnimating: true,
    })
    expect(complete).not.toHaveBeenCalled()
    act(() => result.current.completeWipe())
    expect(result.current.wipeState).toBeNull()
    act(() => result.current.completeWipe())
    expect(complete).toHaveBeenCalledTimes(1)
    expect(superseded).not.toHaveBeenCalled()
  })

  it('covers the opposite corner with a 50px margin from each quadrant', () => {
    const { innerWidth: width, innerHeight: height } = window
    for (const x of [10, width - 10]) {
      for (const y of [20, height - 20]) {
        expect(calculateMaxRadius({ x, y })).toBeCloseTo(Math.hypot(width - 10, height - 20) + 50)
      }
    }
  })
})
