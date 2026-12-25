import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('native color picking', () => {
  it('reports unavailable and returns null without browser support', async () => {
    const { hasEyeDropper, pickColorNative } = await import('@/helpers/eyeDropper')
    expect(hasEyeDropper).toBe(false)
    await expect(pickColorNative()).resolves.toBeNull()
  })

  it('returns the selected sRGB color', async () => {
    vi.stubGlobal('EyeDropper', class {
      async open() { return { sRGBHex: '#ab12cd' } }
    })
    const { hasEyeDropper, pickColorNative } = await import('@/helpers/eyeDropper')
    expect(hasEyeDropper).toBe(true)
    await expect(pickColorNative()).resolves.toBe('#ab12cd')
  })

  it('treats user cancellation as no selection', async () => {
    vi.stubGlobal('EyeDropper', class {
      async open() { throw new DOMException('Cancelled', 'AbortError') }
    })
    const { pickColorNative } = await import('@/helpers/eyeDropper')
    await expect(pickColorNative()).resolves.toBeNull()
  })
})
