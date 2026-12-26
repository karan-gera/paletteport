import { describe, expect, it } from 'vitest'
import { ROLES, type DesignSystem } from '@/helpers/designRoles'
import { designTokens } from '@/helpers/designTokens'

const system: DesignSystem = {
  light: {
    background: '#ffffff', surface: '#eeeeee', text: '#000000',
    primary: '#0033ff', onPrimary: '#ffffff', border: '#777777',
  },
  dark: {
    background: '#000000', surface: '#111111', text: '#ffffff',
    primary: '#ff9900', onPrimary: '#000000', border: '#888888',
  },
}

describe('designTokens', () => {
  it('defaults to light with scoped overrides and stable kebab-case variables', () => {
    expect(designTokens(system, 'css')).toBe(`:root, [data-theme="light"] {
  --color-background: #ffffff;
  --color-surface: #eeeeee;
  --color-text: #000000;
  --color-primary: #0033ff;
  --color-on-primary: #ffffff;
  --color-border: #777777;
}

[data-theme="dark"] {
  --color-background: #000000;
  --color-surface: #111111;
  --color-text: #ffffff;
  --color-primary: #ff9900;
  --color-on-primary: #000000;
  --color-border: #888888;
}`)
  })

  it('preserves every role, including repeated values, as grouped sRGB tokens', () => {
    const groups = JSON.parse(designTokens(system, 'json'))
    expect(Object.keys(groups)).toEqual(['light', 'dark'])
    for (const mode of ['light', 'dark'] as const) {
      expect(Object.keys(groups[mode])).toEqual(ROLES)
      for (const role of ROLES) {
        const hex = system[mode][role]
        const components = [1, 3, 5].map(i => Number('0x' + hex.slice(i, i + 2)) / 255)
        expect(groups[mode][role]).toEqual({
          $type: 'color',
          $value: { colorSpace: 'srgb', components, hex },
        })
      }
    }
  })
})
