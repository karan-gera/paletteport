import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useGradientStops } from '@/hooks/useGradientStops'

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it('reads persisted gradient state only at initialization', () => {
  const read = vi.spyOn(Storage.prototype, 'getItem')
  const { rerender } = renderHook(() => useGradientStops())
  expect(read).toHaveBeenCalledWith('color-palette:gradient')
  read.mockClear()
  rerender()
  expect(read).not.toHaveBeenCalled()
})

it('avoids another write when palette links are unchanged', () => {
  vi.useFakeTimers()
  const write = vi.spyOn(Storage.prototype, 'setItem')
  const colors = ['#112233', '#445566']
  const ids = ['a', 'b']
  const { result } = renderHook(() => useGradientStops(colors, ids))
  act(() => vi.runOnlyPendingTimers())
  write.mockClear()
  const stops = result.current.stops
  act(() => result.current.syncPaletteColors(colors.map((hex, i) => ({ hex, id: ids[i] }))))
  expect(result.current.stops).toBe(stops)
  act(() => vi.runOnlyPendingTimers())
  expect(write).not.toHaveBeenCalled()
})
