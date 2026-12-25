import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useViewNavigation } from '@/hooks/useViewNavigation'
import { useGradientStops } from '@/hooks/useGradientStops'

function setup(current: string[]) {
  const setNotification = vi.fn()
  const colorIds = current.map((_, i) => String(i))
  const { result } = renderHook(() => useViewNavigation({
    current, colorIds, gradientState: useGradientStops([], []), setNotification,
  }))
  return { result, setNotification }
}

it('keeps navigation usable when browser storage is blocked', () => {
  const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('blocked') })
  try {
    const { result } = setup(['#112233', '#ffffff'])
    expect(result.current.gradientPreviewRatio).toBeCloseTo(16 / 9)
    act(() => result.current.setGradientPreviewRatio(1))
    expect(result.current.gradientPreviewRatio).toBe(1)
    act(() => result.current.handleTogglePreview())
    expect(result.current.showPreviewOverlay).toBe(true)
    act(() => result.current.closePreviews())
    act(() => result.current.handleToggleView())
    expect(result.current.activeView).toBe('gradient')
    act(() => result.current.handleRedrawGradient())
    act(() => result.current.handleTogglePreview())
    expect(result.current.showGradientPreviewOverlay).toBe(true)
    act(() => result.current.closePreviews())
    act(() => result.current.handleToggleExtract())
    expect(result.current.activeView).toBe('extract')
    act(() => result.current.handleToggleExtract())
    expect(result.current.activeView).toBe('palette')
  } finally { blocked.mockRestore() }
})

it('explains why a blank palette cannot start a gradient', () => {
  const {result, setNotification} = setup([])
  act(() => result.current.handleToggleView())
  expect(result.current.activeView).toBe('palette')
  expect(setNotification).toHaveBeenCalledWith('add colors to the palette first')
})
