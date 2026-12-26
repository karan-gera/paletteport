import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useSwapMode } from '@/hooks/useSwapMode'

function enterSwapMode() {
  const swapColors = vi.fn()
  const setEditIndex = vi.fn()
  const { result } = renderHook(() => useSwapMode({ swapColors, setEditIndex }))
  act(() => result.current.toggleSwapMode())
  return { result, swapColors, setEditIndex }
}

describe('useSwapMode', () => {
  it('dismisses editing and stays ready for another pair after a swap', () => {
    const { result, swapColors, setEditIndex } = enterSwapMode()
    expect(setEditIndex).toHaveBeenCalledWith(null)
    act(() => result.current.handleSwapClick(0))
    expect(result.current.swapSelection).toBe(0)
    expect(swapColors).not.toHaveBeenCalled()
    act(() => result.current.handleSwapClick(2))
    expect(swapColors).toHaveBeenCalledExactlyOnceWith(0, 2)
    expect(result.current).toMatchObject({ swapMode: true, swapSelection: null })
  })

  it('deselects a repeated swatch without swapping', () => {
    const { result, swapColors } = enterSwapMode()
    act(() => result.current.handleSwapClick(1))
    act(() => result.current.handleSwapClick(1))
    expect(result.current).toMatchObject({ swapMode: true, swapSelection: null })
    expect(swapColors).not.toHaveBeenCalled()
  })

  it.each(['close', 'toggleSwapMode'] as const)('%s discards a pending selection', exit => {
    const { result, swapColors } = enterSwapMode()
    act(() => result.current.handleSwapClick(2))
    act(() => result.current[exit]())
    expect(result.current).toMatchObject({ swapMode: false, swapSelection: null })
    expect(swapColors).not.toHaveBeenCalled()
  })
})
