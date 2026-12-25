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

it('notifies subscribers once even if multiple persistence attempts fail', async () => {
  vi.resetModules()
  const { reportStorageFailure, hasStorageFailure, subscribeStorageFailure } = await import('@/helpers/preferences')
  const listener = vi.fn()
  const unsubscribe = subscribeStorageFailure(listener)
  expect(hasStorageFailure()).toBe(false)
  reportStorageFailure()
  reportStorageFailure()
  await Promise.resolve()
  expect(hasStorageFailure()).toBe(true)
  expect(listener).toHaveBeenCalledTimes(1)
  unsubscribe()
})
