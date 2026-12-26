import { MAX_GRADIENT_STOPS, type GradientConfig, type GradientStop } from './gradientGenerator'

// Parse a single editable gradient value. Reject other CSS instead of asking
// the browser to interpret it or silently losing unsupported color information.
export function parseGradientCSS(input: string): GradientConfig | null {
  if (input.length > 8192) return null
  const match = /^(?:background(?:-image)?\s*:\s*)?(linear|radial|conic)-gradient\(([^()]+)\)\s*;?$/.exec(input.trim().toLowerCase())
  if (!match) return null
  const type = match[1] as GradientConfig['type']
  const parts = match[2].split(',').map(part => part.trim().replace(/\s+/g, ' '))
  if (parts.some(part => !part)) return null
  const header = parts[0].startsWith('#') ? '' : parts.shift()!
  if (parts.length < 2 || parts.length > MAX_GRADIENT_STOPS) return null

  let angle = type === 'linear' ? 180 : 0
  let x = 50
  let y = 50
  let shape: GradientConfig['shape'] = 'ellipse'
  if (header) {
    if (type === 'linear') {
      const directions = ['to top', 'to right', 'to bottom', 'to left']
      const index = directions.indexOf(header)
      if (index >= 0) angle = index * 90
      else if (/^[+-]?\d+(?:\.\d+)?deg$/.test(header)) angle = parseFloat(header)
      else return null
    } else {
      const geometry = /^(?:(circle|ellipse|from [+-]?\d+(?:\.\d+)?deg) )?at (\d+(?:\.\d+)?)% (\d+(?:\.\d+)?)%$/.exec(header)
      const prefix = geometry ? geometry[1] : header
      if (geometry) {
        x = Number(geometry[2])
        y = Number(geometry[3])
        if (x > 100 || y > 100) return null
      }
      if (prefix) {
        if (type === 'radial' && (prefix === 'circle' || prefix === 'ellipse')) shape = prefix
        else if (type === 'conic' && /^from [+-]?\d+(?:\.\d+)?deg$/.test(prefix)) angle = parseFloat(prefix.slice(5))
        else return null
      }
    }
  }
  if (!Number.isFinite(angle)) return null
  if (angle < 0 || angle > 360) angle = ((angle % 360) + 360) % 360

  const stops: GradientStop[] = []
  let previous = 0
  for (const [i, part] of parts.entries()) {
    const stop = /^#([a-f\d]{3}|[a-f\d]{6})(?: (\d+(?:\.\d+)?)%)?$/.exec(part)
    if (!stop) return null
    const digits = stop[1].length === 3 ? stop[1].replace(/./g, '$&$&') : stop[1]
    const position = stop[2] ? Number(stop[2]) : i === 0 ? 0 : i === parts.length - 1 ? 100 : NaN
    stops.push({ id: crypto.randomUUID(), hex: '#' + digits, position, source: { type: 'custom' } })
    if (Number.isNaN(position)) continue
    if (position > 100 || position < stops[previous].position) return null
    // CSS distributes runs of unspecified stops between the surrounding anchors.
    for (let j = previous + 1; j < i; j++) {
      const start = stops[previous].position
      stops[j].position = start + (position - start) * (j - previous) / (i - previous)
    }
    previous = i
  }
  return { type, angle, shape, x, y, stops }
}
