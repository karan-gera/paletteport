import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useColorEditing } from '@/hooks/useColorEditing'

describe('useColorEditing', () => {
  it('switches between panels and cancels without writing history', () => {
    const push = vi.fn()
    const { result } = renderHook(() => useColorEditing({ current: ['#112233', '#abcdef'], push }))
    expect(result.current.isAnyOpen).toBe(false)
    act(() => result.current.openEdit(0))
    expect(result.current).toMatchObject({ editIndex: 0, isAnyOpen: true })
    act(() => result.current.openVariations(1))
    expect(result.current).toMatchObject({ editIndex: null, variationsIndex: 1, isAnyOpen: true })
    act(() => result.current.openEdit(1))
    expect(result.current).toMatchObject({ editIndex: 1, variationsIndex: null })
    act(() => result.current.closeAll())
    expect(result.current.isAnyOpen).toBe(false)
    expect(push).not.toHaveBeenCalled()
  })

  it.each([
    ['openEdit', 'handleEditSave'],
    ['openVariations', 'replaceColorFromVariation'],
  ] as const)('%s commits one replacement against the latest palette', (open, save) => {
    const push = vi.fn()
    const { result, rerender } = renderHook((current: string[]) => useColorEditing({ current, push }), {
      initialProps: ['#000000', '#aaaaaa'],
    })
    act(() => result.current[open](1))
    const latest = ['#ffffff', '#aaaaaa']
    rerender(latest)
    act(() => result.current[save](1, '#123456'))
    expect(push).toHaveBeenCalledExactlyOnceWith(['#ffffff', '#123456'])
    expect(latest).toEqual(['#ffffff', '#aaaaaa'])
    expect(result.current.isAnyOpen).toBe(false)
  })
})
