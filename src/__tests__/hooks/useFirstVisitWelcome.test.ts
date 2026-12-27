import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FIRST_VISIT_WELCOME_KEY, useFirstVisitWelcome } from '@/hooks/useFirstVisitWelcome'

describe('useFirstVisitWelcome', () => {
  it('opens the welcome dialog on a first visit', () => {
    const { result } = renderHook(() => useFirstVisitWelcome())

    expect(result.current.isWelcomeOpen).toBe(true)
  })

  it('stays closed after the welcome has been dismissed', () => {
    localStorage.setItem(FIRST_VISIT_WELCOME_KEY, '1')

    const { result } = renderHook(() => useFirstVisitWelcome())

    expect(result.current.isWelcomeOpen).toBe(false)
  })

  it('persists dismissal and closes the dialog', () => {
    const { result } = renderHook(() => useFirstVisitWelcome())

    act(() => result.current.dismissWelcome())

    expect(result.current.isWelcomeOpen).toBe(false)
    expect(localStorage.getItem(FIRST_VISIT_WELCOME_KEY)).toBe('1')
  })
})

it('allows dismissal for this visit when the browser denies storage access', () => {
  const denied = new DOMException('blocked', 'SecurityError')
  const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw denied })
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const { result } = renderHook(useFirstVisitWelcome)
    expect(result.current.isWelcomeOpen).toBe(true)
    act(() => result.current.dismissWelcome())
    expect(result.current.isWelcomeOpen).toBe(false)
    expect(warn).toHaveBeenCalledWith(expect.any(String), denied)
  } finally {
    storage.mockRestore()
    warn.mockRestore()
  }
})
