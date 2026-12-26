import { describe, expect, it, vi } from 'vitest'
import { parseGradientCSS } from '@/helpers/gradientImport'
import {
  generateGradientCSS, generateGradientPNGStrip, generateGradientSVGFile, generateGradientTailwind, initStopsFromPalette,
} from '@/helpers/gradientGenerator'

describe.each(['radial', 'conic'] as const)('%s gradient', type => {
  const colors = ['#ff0000', '#00ff00', '#0000ff']
  const config = {
    type, shape: 'circle' as const, angle: 36, x: 15, y: 72,
    stops: initStopsFromPalette(colors, ['a', 'b', 'c']),
  }
  const css = generateGradientCSS(config)

  it('serializes the geometry in css and tailwind', () => {
    const prefix = type === 'radial' ? 'circle' : 'from 36deg'
    expect(css.startsWith(`${type}-gradient(${prefix} at 15% 72%, `)).toBe(true)
    expect(generateGradientTailwind(config).css).toBe(`bg-[${css.replaceAll(' ', '_')}]`)
  })

  it('round-trips every palette color and position as custom stops', () => {
    const parsed = parseGradientCSS(css)!
    expect(parsed.stops.map(stop => stop.hex)).toEqual(colors)
    expect(parsed.stops.every(stop => stop.source.type === 'custom')).toBe(true)
    expect(generateGradientCSS(parsed)).toBe(css)
  })

  it('exports a radial svg or explicitly rejects unsupported conic svg', () => {
    if (type === 'conic') expect(() => generateGradientSVGFile(config)).toThrow(/conic/)
    else expect(generateGradientSVGFile(config)).toContain('translate(288 777.6)')
  })
})

describe('parseGradientCSS', () => {
  it('expands shorthand, interpolates missing positions, and preserves hard edges', () => {
    const parsed = parseGradientCSS('background: LINEAR-gradient(to right, #abc 5%, #ddd, #123 85%, #fff 85%);')!
    expect(generateGradientCSS(parsed)).toBe('linear-gradient(90deg, #aabbcc 5%, #dddddd 45%, #112233 85%, #ffffff 85%)')
    expect(generateGradientTailwind(parsed).css).toContain('#112233')
  })

  it('defaults to an ellipse and wraps negative angles', () => {
    expect(parseGradientCSS('radial-gradient(#000,#fff)')).toMatchObject({ shape: 'ellipse', x: 50, y: 50 })
    expect(parseGradientCSS('conic-gradient(from -10deg, #000,#fff)')?.angle).toBe(350)
  })

  it.each([
    'linear-gradient(#fff)', 'linear-gradient(,#fff,#123)', 'linear-gradient(#fff 50%,#123 49%)',
    'conic-gradient(at 101% 0%,#fff,#123)', 'radial-gradient(from 20deg,#fff,#123)',
    'linear-gradient(url(x),#fff)', 'linear-gradient(#fff,#123); color:red',
    'linear-gradient(#fff,#123 120%)', 'linear-gradient(#fff,#1234)',
    `linear-gradient(${Array(52).fill('#fff').join(',')})`,
  ])('rejects invalid or unsupported css %s', css => {
    expect(parseGradientCSS(css)).toBeNull()
  })
})

it('paints the correct conic origin and radial ellipse axes in portrait pngs', async () => {
  const gradient = { addColorStop: vi.fn() }
  const context = {
    createConicGradient: vi.fn(() => gradient),
    createRadialGradient: vi.fn(() => gradient),
    fillRect: vi.fn(),
    scale: vi.fn(),
  }
  const canvas = document.createElement('canvas')
  Object.defineProperty(canvas, 'getContext', { value: () => context })
  vi.spyOn(canvas, 'toBlob').mockImplementation(callback => callback(new Blob()))
  const create = vi.spyOn(document, 'createElement').mockReturnValue(canvas)
  try {
    await generateGradientPNGStrip(parseGradientCSS('conic-gradient(at 25% 50%,#000,#fff)')!, 0.5)
    expect(context.createConicGradient).toHaveBeenCalledWith(-Math.PI / 2, 240, 960)
    await generateGradientPNGStrip(parseGradientCSS('radial-gradient(#000,#fff)')!, 0.5)
    expect(context.scale).toHaveBeenCalledWith(1, 2)
    expect(context.createRadialGradient).toHaveBeenCalledWith(480, 480, 0, 480, 480, 480 * Math.SQRT2)
    expect(context.fillRect).toHaveBeenLastCalledWith(0, 0, 960, 960)
  } finally {
    create.mockRestore()
  }
})
