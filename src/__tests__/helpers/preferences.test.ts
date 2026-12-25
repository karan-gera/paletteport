import { expect, it, vi } from 'vitest'
import { preferences } from '@/helpers/preferences'

it('reads, updates and clears preferences when available', () => {
  preferences.setItem('key', 'test')
  expect(preferences.getItem('key')).toBe('test')
  preferences.removeItem('key')
  expect(preferences.getItem('key')).toBeNull()
})

it('falls back when storage access itself throws', () => {
  const blocked = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new Error('blocked') })
  try {
    preferences.setItem('key', 'value')
    preferences.removeItem('key')
    expect(preferences.getItem('key')).toBeNull()
  } finally { blocked.mockRestore() }
})
