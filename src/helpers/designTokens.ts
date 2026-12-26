import { hexToRgb } from './colorTheory'
import { ROLES, type DesignSystem } from './designRoles'

const MODES = ['light', 'dark'] as const

/** Export both themes separately from the indexed palette file formats. */
export function designTokens(system: DesignSystem, format: 'css' | 'json'): string {
  if (format === 'css') {
    return MODES.map(mode => {
      const selector = mode === 'light' ? ':root, [data-theme="light"]' : '[data-theme="dark"]'
      const variables = ROLES.map(role => {
        const name = role.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
        return `  --color-${name}: ${system[mode][role]};`
      })
      return `${selector} {\n${variables.join('\n')}\n}`
    }).join('\n\n')
  }

  const groups = MODES.map(mode => {
    const tokens = ROLES.map(role => {
      const hex = system[mode][role]
      const { r, g, b } = hexToRgb(hex)
      return [role, {
        $type: 'color',
        $value: { colorSpace: 'srgb', components: [r / 255, g / 255, b / 255], hex },
      }]
    })
    return [mode, Object.fromEntries(tokens)]
  })
  return JSON.stringify(Object.fromEntries(groups), null, 2)
}
