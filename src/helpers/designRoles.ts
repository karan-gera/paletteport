import { hexToOklch } from '@/helpers/colorTheory'
import { contrastRatio, relativeLuminance } from '@/helpers/contrast'

export const ROLES = ['background', 'surface', 'text', 'primary', 'onPrimary', 'border'] as const
export type Mode = 'light' | 'dark'
export type Role = typeof ROLES[number]
export type Roles = Record<Role, string>
export type DesignSystem = Record<Mode, Roles>

const BLACK = '#000000'
const WHITE = '#ffffff'

export function designColors(colors: readonly string[]): string[] {
  return [...new Set(colors
    .filter(color => typeof color === 'string' && /^#?[\da-f]{6}$/i.test(color))
    .map(color => '#' + color.replace('#', '').toLowerCase()))]
}

/** Seed independent themes without writing fallback colors into the palette. */
export function createDesignSystem(colors: readonly string[]): DesignSystem {
  const palette = designColors(colors)
  const byLightness = palette.sort((a, b) => relativeLuminance(a) - relativeLuminance(b))
  const byChroma = [...palette].sort((a, b) => hexToOklch(b).c - hexToOklch(a).c)

  function theme(mode: Mode): Roles {
    const light = mode === 'light'
    const ink = light ? BLACK : WHITE
    const paper = light ? WHITE : BLACK
    const fromInk = light ? byLightness : [...byLightness].reverse()
    // Leave headroom for readable text on both the page and the card.
    const papers = fromInk.filter(color => contrastRatio(color, ink) >= 7)
    const background = papers.at(-1) ?? paper
    const surface = papers.at(-2) ?? paper

    function againstBoth(color: string) {
      return Math.min(contrastRatio(color, background), contrastRatio(color, surface))
    }

    const text = fromInk.find(color => againstBoth(color) >= 4.5) ?? ink
    const primary = byChroma.find(color => againstBoth(color) >= 3) ?? text
    const border = [...fromInk].reverse().find(color => againstBoth(color) >= 3) ?? text
    const onPrimary = fromInk.find(color => contrastRatio(color, primary) >= 4.5)
      ?? (contrastRatio(primary, ink) >= 4.5 ? ink : paper)

    return { background, surface, text, primary, onPrimary, border }
  }

  return { light: theme('light'), dark: theme('dark') }
}
