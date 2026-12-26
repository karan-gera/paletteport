import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePresetControl } from '@/hooks/usePresetControl'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('usePresetControl', () => {
  it('sends generated preset colors through the palette callback', () => {
    const onApplyPalette = vi.fn()
    const { result } = renderHook(() => usePresetControl({
      current: ['#111111', '#222222'],
      lockedStates: [false, false],
      onApplyPalette,
      onNeedsConfirmation: vi.fn(),
    }))

    act(() => result.current.applyPreset('pastel'))

    expect(onApplyPalette).toHaveBeenCalledOnce()
    expect(onApplyPalette.mock.calls[0][0]).toHaveLength(5)
  })

  it('requests confirmation instead of applying when a color is locked', () => {
    const onApplyPalette = vi.fn()
    const onNeedsConfirmation = vi.fn()
    const { result } = renderHook(() => usePresetControl({
      current: ['#111111', '#222222'],
      lockedStates: [true, false],
      onApplyPalette,
      onNeedsConfirmation,
    }))

    act(() => result.current.handlePresetSelect('neon'))

    expect(onNeedsConfirmation).toHaveBeenCalledWith('neon')
    expect(onApplyPalette).not.toHaveBeenCalled()
  })

  it('rerolls an active preset through the palette callback', () => {
    const onApplyPalette = vi.fn()
    const { result } = renderHook(() => usePresetControl({
      current: ['#333333', '#777777', '#bbbbbb'],
      lockedStates: [false, false, false],
      onApplyPalette,
      onNeedsConfirmation: vi.fn(),
    }))

    expect(result.current.activePresetId).toBe('monochrome')

    act(() => result.current.rerollPreset())

    expect(onApplyPalette).toHaveBeenCalledOnce()
  })
})

describe('preset cycling', () => {
  it.each([
    { current: ['#000000', '#ffffff'], active: null, next: 'pastel' },
    { current: ['#333333', '#777777'], active: 'monochrome', next: 'warm' },
    { current: ['#806666', '#668080'], active: 'muted', next: 'pastel' },
  ])('asks before cycling from $current to $next with locks', ({ current, active, next }) => {
    const onApplyPalette = vi.fn()
    const onNeedsConfirmation = vi.fn()
    const { result } = renderHook(() => usePresetControl({
      current, lockedStates: [true, false], onApplyPalette, onNeedsConfirmation,
    }))
    expect(result.current.activePresetId).toBe(active)
    act(() => result.current.cyclePreset())
    expect(onNeedsConfirmation).toHaveBeenCalledExactlyOnceWith(next)
    expect(onApplyPalette).not.toHaveBeenCalled()
  })

  it('ignores unknown presets and inactive rerolls, then applies an unlocked selection', () => {
    const onApplyPalette = vi.fn()
    const onNeedsConfirmation = vi.fn()
    const { result } = renderHook(() => usePresetControl({
      current: undefined, lockedStates: [], onApplyPalette, onNeedsConfirmation,
    }))
    act(() => result.current.rerollPreset())
    act(() => result.current.applyPreset('unknown'))
    expect(onApplyPalette).not.toHaveBeenCalled()
    act(() => result.current.handlePresetSelect('neon'))
    expect(onApplyPalette).toHaveBeenCalledOnce()
    expect(onNeedsConfirmation).not.toHaveBeenCalled()
  })
})
