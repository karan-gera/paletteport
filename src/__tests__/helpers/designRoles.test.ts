import { describe, expect, it } from 'vitest'
import { contrastRatio, relativeLuminance } from '@/helpers/contrast'
import { createDesignSystem, designColors, ROLES } from '@/helpers/designRoles'

it('offers only distinct css hex values for role selection', () => {
  expect(designColors(['ff0000', '#FF0000', 'red', '#fff', '#ffffff', 'invalid'])).toEqual(['#ff0000', '#ffffff'])
})

describe('createDesignSystem', () => {
  it('prefers a vivid action and reuses eligible palette colors', () => {
    const palette = Object.freeze(['#FF0000', 'FFFFFF', '#000000', '#ff0000'])
    const system = createDesignSystem(palette)
    for (const roles of Object.values(system)) {
      expect(roles.primary).toBe('#ff0000')
      expect(roles.onPrimary).toBe('#000000')
      expect(Object.values(roles).every(color => ['#ff0000', '#ffffff', '#000000'].includes(color))).toBe(true)
    }
    expect(system.light.text).toBe('#000000')
    expect(system.dark.text).toBe('#ffffff')
  })

  it('assigns distinct page and card colors when available', () => {
    const { light, dark } = createDesignSystem(['#222222', '#eeeeee', '#ffffff', '#000000'])
    expect(light).toMatchObject({ background: '#ffffff', surface: '#eeeeee' })
    expect(dark).toMatchObject({ background: '#000000', surface: '#222222' })
  })

  it.each([
    { colors: [] },
    { colors: ['invalid', '#123', '#ffffffff', 'var(--x)'] },
    { colors: ['#777777', '#777777'] },
    { colors: ['#ffff00', '#eeeeee'] },
    { colors: ['#111111', '#222222'] },
    { colors: ['#999999', '#aaaaaa', '#bbccdd', '#443366', '#343434'] },
  ])('keeps both themes usable for $colors', ({ colors }) => {
    const system = createDesignSystem(colors)
    expect(relativeLuminance(system.light.background)).toBeGreaterThan(relativeLuminance(system.dark.background))
    for (const roles of Object.values(system)) {
      expect(Object.keys(roles)).toEqual(ROLES)
      for (const color of Object.values(roles)) expect(color).toMatch(/^#[a-f0-9]{6}$/)
      for (const base of [roles.background, roles.surface]) {
        expect(contrastRatio(roles.text, base)).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(roles.primary, base)).toBeGreaterThanOrEqual(3)
        expect(contrastRatio(roles.border, base)).toBeGreaterThanOrEqual(3)
      }
      expect(contrastRatio(roles.onPrimary, roles.primary)).toBeGreaterThanOrEqual(4.5)
    }
  })
})
