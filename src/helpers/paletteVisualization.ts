export type RoleIndices = { bg: number; heading: number; accent: number }

export function autoAssignTitleRoles(palette: string[]): RoleIndices {
  const n = palette.length
  if (n === 0) return { bg: 0, heading: 0, accent: 0 }
  const items = palette.map((hex, i) => ({ i, lum: hexLuminance(hex), sat: hexSaturation(hex) }))

  // bg: darkest if palette leans dark, lightest if palette leans light
  const avgLum = items.reduce((s, c) => s + c.lum, 0) / items.length
  const bgItem = avgLum <= 0.5
    ? items.reduce((best, c) => c.lum < best.lum ? c : best)   // darkest
    : items.reduce((best, c) => c.lum > best.lum ? c : best)   // lightest
  const bg = bgItem.i

  // heading: best WCAG contrast vs bg from remaining colors
  const bgLum = bgItem.lum
  const rest = items.filter(c => c.i !== bg)
  const contrast = (lA: number, lB: number) =>
    (Math.max(lA, lB) + 0.05) / (Math.min(lA, lB) + 0.05)
  const headingItem = rest.length > 0
    ? rest.reduce((best, c) => contrast(bgLum, c.lum) > contrast(bgLum, best.lum) ? c : best)
    : bgItem
  const heading = headingItem.i

  // accent: most saturated remaining color; fall back to most saturated overall
  const rest2 = items.filter(c => c.i !== bg && c.i !== heading)
  const accent = (rest2.length > 0 ? rest2 : items)
    .reduce((best, c) => c.sat > best.sat ? c : best).i

  return { bg, heading, accent }
}


export type UIRoles = {
  background:  number
  foreground:  number
  card:        number
  primary:     number
  accent:      number
  border:      number
  muted:       number
  destructive: number
}

export type UIColors = Record<keyof UIRoles, string>

function hexLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const lin = (c: number) => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function hexSaturation(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return 0
  const d = max - min
  return l > 0.5 ? d / (2 - max - min) : d / (max + min)
}

export function autoAssignUIRoles(palette: string[]): UIRoles {
  if (palette.length === 0) {
    const z = 0
    return { background: z, foreground: z, card: z, primary: z, accent: z, border: z, muted: z, destructive: z }
  }
  const items = palette.map((hex, i) => ({ i, lum: hexLuminance(hex), sat: hexSaturation(hex) }))
  const byLum = [...items].sort((a, b) => b.lum - a.lum)
  const bySat = [...items].sort((a, b) => b.sat - a.sat)
  const n = byLum.length
  return {
    background:  byLum[0].i,
    foreground:  byLum[n - 1].i,
    card:        byLum[Math.min(1, n - 1)].i,
    primary:     bySat[0].i,
    accent:      bySat[Math.min(1, n - 1)].i,
    border:      byLum[Math.floor(n / 2)].i,
    muted:       byLum[Math.max(n - 2, 0)].i,
    destructive: bySat[Math.min(2, n - 1)].i,
  }
}


export function buildThemeVars(colors: UIColors): React.CSSProperties {
  const fgOn = (hex: string) => hexLuminance(hex) > 0.35 ? '#000000' : '#ffffff'
  return {
    '--background':           colors.background,
    '--foreground':           colors.foreground,
    '--card':                 colors.card,
    '--card-foreground':      colors.foreground,
    '--popover':              colors.card,
    '--popover-foreground':   colors.foreground,
    '--primary':              colors.primary,
    '--primary-foreground':   fgOn(colors.primary),
    '--secondary':            colors.card,
    '--secondary-foreground': colors.foreground,
    '--muted':                colors.card,
    '--muted-foreground':     colors.muted,
    '--accent':               colors.accent,
    '--accent-foreground':    fgOn(colors.accent),
    '--border':               colors.border,
    '--input':                colors.border,
    '--ring':                 colors.primary,
    '--destructive':          colors.destructive,
  } as React.CSSProperties
}
