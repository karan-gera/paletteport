import { contrastRatio } from './contrast'
import type { Role, Roles } from './designRoles'

type Pair<T> = { foreground: T; background: T; ratio: number }

const textMinimum = 4.5
const checks: [Role, Role, number][] = [
  ['text', 'background', textMinimum],
  ['text', 'surface', textMinimum],
  ['onPrimary', 'primary', textMinimum],
  ['border', 'surface', 3],
  ['primary', 'surface', 3],
]

/** Keep both orientations together, breaking contrast ties in palette order. */
export function suggestPairs(colors: readonly string[]): Pair<string>[] {
  const unique = [...new Set(colors
    .filter(color => /^#?[0-9a-f]{6}$/i.test(color))
    .map(color => '#' + color.replace('#', '').toLowerCase()))]
  const pairs: Pair<string>[] = []
  for (const [index, foreground] of unique.entries()) {
    for (const background of unique.slice(index + 1)) {
      const ratio = contrastRatio(foreground, background)
      if (ratio >= textMinimum) {
        pairs.push({ foreground, background, ratio }, { foreground: background, background: foreground, ratio })
      }
    }
  }
  return pairs.sort((a, b) => b.ratio - a.ratio)
}

export function checkPairs(roles: Roles): (Pair<Role> & { minimum: number })[] {
  return checks.map(([foreground, background, minimum]) => ({
    foreground,
    background,
    minimum,
    ratio: contrastRatio(roles[foreground], roles[background]),
  }))
}
