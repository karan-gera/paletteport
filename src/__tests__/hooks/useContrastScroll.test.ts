import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useContrastScroll } from '@/hooks/useContrastScroll'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

vi.mock('@/hooks/usePrefersReducedMotion', () => ({ usePrefersReducedMotion: vi.fn() }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('contrast scroll', () => {
  it.each([true, false])('waits for delayed content and cancels on collapse (reduced %s)', reduced => {
    vi.useFakeTimers()
    vi.stubGlobal('scrollTo', vi.fn())
    vi.mocked(usePrefersReducedMotion).mockReturnValue(reduced)
    const { result, rerender } = renderHook(useContrastScroll, { initialProps: true })
    act(() => result.current(document.createElement('div')))
    act(() => vi.runOnlyPendingTimers())
    expect(window.scrollTo).not.toHaveBeenCalled()
    rerender(false)
    act(() => result.current(null))
    rerender(true)
    act(() => vi.advanceTimersByTime(900))
    expect(window.scrollTo).not.toHaveBeenCalled()
    act(() => result.current(document.createElement('div')))
    act(() => vi.advanceTimersByTime(reduced ? 0 : 350))
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: document.body.scrollHeight, behavior: reduced ? 'instant' : 'smooth',
    })
    rerender(false)
    rerender(true)
    rerender(false)
    act(() => vi.runOnlyPendingTimers())
    expect(window.scrollTo).toHaveBeenCalledTimes(1)
  })
})
