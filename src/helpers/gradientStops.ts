// ─── Types ────────────────────────────────────────────────────────────────────

export type GradientStop = {
  id: string
  position: number // 0–100
  hex: string      // resolved color (always current)
  source:
    | { type: 'palette'; colorId: string }
    | { type: 'custom' }
}

// ─── Initialization ───────────────────────────────────────────────────────────

export function initStopsFromPalette(
  colors: string[],
  colorIds: string[],
): GradientStop[] {
  if (colors.length === 0) return []

  if (colors.length === 1) {
    return [
      {
        id: crypto.randomUUID(),
        position: 0,
        hex: colors[0],
        source: { type: 'palette', colorId: colorIds[0] },
      },
      {
        id: crypto.randomUUID(),
        position: 100,
        hex: colors[0],
        source: { type: 'palette', colorId: colorIds[0] },
      },
    ]
  }

  return colors.map((hex, i) => ({
    id: crypto.randomUUID(),
    position: Math.round((i / (colors.length - 1)) * 100),
    hex,
    source: { type: 'palette', colorId: colorIds[i] },
  }))
}
