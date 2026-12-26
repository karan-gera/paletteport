// ─── Types ────────────────────────────────────────────────────────────────────

export const MAX_GRADIENT_STOPS = 51

export type GradientStop = {
  id: string
  position: number // 0–100
  hex: string      // resolved color (always current)
  source:
    | { type: 'palette'; colorId: string }
    | { type: 'custom' }
}

export type LinearGradientConfig = {
  type: 'linear'
  angle: number // 0–360 degrees
  stops: GradientStop[]
}

export type GradientGeometry = {
  type: 'linear' | 'radial' | 'conic'
  x: number
  y: number
  shape: 'circle' | 'ellipse'
}

export type GradientConfig = GradientGeometry & Pick<LinearGradientConfig, 'angle' | 'stops'>
type ExportConfig = GradientConfig | LinearGradientConfig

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

// ─── Internal helpers ─────────────────────────────────────────────────────────

function sortedStops(stops: GradientStop[]): GradientStop[] {
  return [...stops].sort((a, b) => a.position - b.position)
}

// CSS projects the corners onto the gradient line through the center.
function linearEndpoints(angle: number, width: number, height: number) {
  const radians = angle * Math.PI / 180
  const x = Math.sin(radians)
  const y = -Math.cos(radians)
  const half = (width * Math.abs(x) + height * Math.abs(y)) / 2
  return [width / 2 - x * half, height / 2 - y * half,
    width / 2 + x * half, height / 2 + y * half] as const
}

// The default CSS size is farthest-corner. For ellipses the aspect ratio
// comes from farthest-side, then both axes grow until they reach that corner.
function radialAxes(config: GradientConfig, width: number, height: number) {
  const cx = width * config.x / 100
  const cy = height * config.y / 100
  const dx = Math.max(cx, width - cx)
  const dy = Math.max(cy, height - cy)
  const radius = Math.hypot(dx, dy)
  const rx = config.shape === 'circle' ? radius : dx * Math.SQRT2
  const ry = config.shape === 'circle' ? radius : dy * Math.SQRT2
  return { cx, cy, rx, ry }
}

// ─── CSS ─────────────────────────────────────────────────────────────────────

export function generateLinearGradientCSS(config: LinearGradientConfig): string {
  return generateGradientCSS(config)
}

export function generateGradientCSS(config: ExportConfig): string {
  const stopList = sortedStops(config.stops)
    .map(s => `${s.hex} ${s.position}%`)
    .join(', ')
  if (config.type !== 'linear') {
    const prefix = config.type === 'radial' ? config.shape : `from ${config.angle}deg`
    return `${config.type}-gradient(${prefix} at ${config.x}% ${config.y}%, ${stopList})`
  }
  return `linear-gradient(${config.angle}deg, ${stopList})`
}

// ─── SVG ─────────────────────────────────────────────────────────────────────

function exportDimensions(aspectRatio: number): { width: number; height: number } {
  const MAX_DIM = 1920
  const h = Math.round(MAX_DIM / aspectRatio)
  if (h <= MAX_DIM) return { width: MAX_DIM, height: h }
  // Portrait: clamp height to MAX_DIM, compute width
  return { width: Math.round(MAX_DIM * aspectRatio), height: MAX_DIM }
}

export function generateGradientSVGFile(
  config: ExportConfig,
  aspectRatio = 16 / 9,
): string {
  if (config.type === 'conic') throw new Error('svg does not support conic gradients')
  const stops = sortedStops(config.stops)
  const { width, height } = exportDimensions(aspectRatio)
  const stopElements = stops
    .map(s => `    <stop offset="${s.position}%" stop-color="${s.hex}"/>`)
    .join('\n')

  let definition: string
  if (config.type === 'radial') {
    const { cx, cy, rx, ry } = radialAxes(config, width, height)
    definition = `<radialGradient id="grad" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${cx} ${cy}) scale(${rx} ${ry})">
${stopElements}
    </radialGradient>`
  } else {
    const [x1, y1, x2, y2] = linearEndpoints(config.angle, width, height)
    definition = `<linearGradient id="grad" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
${stopElements}
    </linearGradient>`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    ${definition}
  </defs>
  <rect width="${width}" height="${height}" fill="url(#grad)"/>
</svg>`
}

// ─── PNG strip ───────────────────────────────────────────────────────────────

export async function generateGradientPNGStrip(
  config: ExportConfig,
  aspectRatio = 16 / 9,
): Promise<Blob> {
  const { width, height } = exportDimensions(aspectRatio)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  let grad: CanvasGradient
  let fillHeight = height
  if (config.type === 'radial') {
    const { cx, cy, rx, ry } = radialAxes(config, width, height)
    ctx.scale(1, ry / rx)
    fillHeight = height * rx / ry
    grad = ctx.createRadialGradient(cx, cy * rx / ry, 0, cx, cy * rx / ry, rx)
  } else if (config.type === 'conic') {
    grad = ctx.createConicGradient((config.angle - 90) * Math.PI / 180,
      width * config.x / 100, height * config.y / 100)
  } else {
    grad = ctx.createLinearGradient(...linearEndpoints(config.angle, width, height))
  }

  for (const stop of sortedStops(config.stops)) {
    grad.addColorStop(stop.position / 100, stop.hex)
  }

  ctx.fillStyle = grad
  ctx.fillRect(0, 0, width, fillHeight)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('Canvas toBlob failed'))),
      'image/png',
    )
  })
}

// ─── Tailwind ────────────────────────────────────────────────────────────────

export type TailwindGradientResult = {
  css: string
  warning?: string
}

export function generateGradientTailwind(
  config: ExportConfig,
): TailwindGradientResult {
  const stops = sortedStops(config.stops)
  const dir = ['to-t', 'to-r', 'to-b', 'to-l', 'to-t'][config.angle / 90]
  if (config.type !== 'linear' || !dir || stops.length > 3 ||
      stops.some((stop, i) => stop.position !== i * 100 / (stops.length - 1))) {
    return {
      css: `bg-[${generateGradientCSS(config).replaceAll(' ', '_')}]`,
      warning: stops.length > 3 ? 'uses an arbitrary value to keep every color stop.' : undefined,
    }
  }
  const via = stops.length === 3 ? ` via-[${stops[1].hex}]` : ''
  return {
    css: `bg-gradient-${dir} from-[${stops[0].hex}]${via} to-[${stops[stops.length - 1].hex}]`,
  }
}
