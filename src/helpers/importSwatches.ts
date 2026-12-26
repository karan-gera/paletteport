import { MAX_COLORS } from './colorTheory'
import { crc32, exportPalette } from './exportFormats'

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error('invalid or unsupported swatches')
}

function rgb(...channels: number[]): string {
  return '#' + channels.map(c => {
    check(c >= 0 && c <= 255)
    return Math.round(c).toString(16).padStart(2, '0')
  }).join('')
}

function readAse(view: DataView): string[] {
  check(view.getUint32(0) === 0x41534546 && view.getUint32(4) === 0x00010000)
  const count = view.getUint32(8)
  const colors: string[] = []
  let offset = 12
  for (let i = 0; i < count; i++) {
    const type = view.getUint16(offset)
    const end = offset + 6 + view.getUint32(offset + 2)
    check(end <= view.byteLength)
    if (type === 1) {
      const model = offset + 8 + view.getUint16(offset + 6) * 2
      check(model + 18 === end && view.getUint32(model) === 0x52474220) // RGB
      check(view.getUint16(end - 2) <= 2) // global, spot, or normal
      colors.push(rgb(...[4, 8, 12].map(n => view.getFloat32(model + n) * 255)))
      check(colors.length <= MAX_COLORS)
    } else {
      check(type === 0xc001 || type === 0xc002) // group boundaries
    }
    offset = end
  }
  check(offset === view.byteLength)
  return colors
}

function readAco(view: DataView): string[] {
  let offset = 0
  function section(version: number) {
    check(view.getUint16(offset) === version)
    const count = view.getUint16(offset + 2)
    check(count <= MAX_COLORS)
    offset += 4
    return Array.from({ length: count }, () => {
      check(view.getUint16(offset) === 0) // RGB
      const color = rgb(...[2, 4, 6].map(n => view.getUint16(offset + n) / 257))
      offset += 10
      if (version === 2) {
        const nameLength = view.getUint32(offset)
        offset += 4 + nameLength * 2
        check(nameLength > 0 && view.getUint16(offset - 2) === 0)
      }
      return color
    })
  }
  const version = view.getUint16(0)
  check(version === 1 || version === 2)
  const colors = section(version)
  if (version === 1 && offset < view.byteLength) {
    const named = section(2)
    check(named.join() === colors.join())
  }
  check(offset === view.byteLength)
  return colors
}

// Only read the single, stored Swatches.json layout written by exportProcreate.
// No archive entries are extracted to disk or decompressed.
function readSwatches(view: DataView): string[] {
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const size = view.getUint32(18, true)
  const directory = 43 + size
  check(view.byteLength === directory + 59 + 22)
  check(view.getUint32(0, true) === 0x04034b50 && view.getUint32(6, true) === 0)
  check(view.getUint32(22, true) === size && view.getUint32(26, true) === 13)
  check(decoder.decode(new Uint8Array(view.buffer, 30, 13)) === 'Swatches.json')
  check(view.getUint32(directory, true) === 0x02014b50)
  check(view.getUint32(directory + 8, true) === 0) // flags and compression
  check(view.getUint32(directory + 16, true) === view.getUint32(14, true))
  check(view.getUint32(directory + 20, true) === size && view.getUint32(directory + 24, true) === size)
  check(view.getUint32(directory + 28, true) === 13 && view.getUint32(directory + 32, true) === 0)
  check(view.getUint32(directory + 42, true) === 0)
  check(decoder.decode(new Uint8Array(view.buffer, directory + 46, 13)) === 'Swatches.json')
  const end = directory + 59
  check(view.getUint32(end, true) === 0x06054b50 && view.getUint32(end + 4, true) === 0)
  check(view.getUint16(end + 8, true) === 1 && view.getUint16(end + 10, true) === 1)
  check(view.getUint32(end + 12, true) === 59 && view.getUint32(end + 16, true) === directory)
  check(view.getUint16(end + 20, true) === 0)
  const payload = new Uint8Array(view.buffer, 43, size)
  check(crc32(payload) === view.getUint32(14, true))
  const data = JSON.parse(decoder.decode(payload))
  check(Array.isArray(data) && data.length === 1)
  const entries = data[0]?.swatches
  check(Array.isArray(entries) && entries.length <= MAX_COLORS)
  return entries.map(({ hue, saturation, brightness, alpha, colorSpace }) => {
    check(alpha === 1 && colorSpace === 0)
    check([hue, saturation, brightness].every(v => Number.isFinite(v) && v >= 0 && v <= 1))
    return rgb(...[5, 3, 1].map(n => {
      const k = (n + hue * 6) % 6
      return 255 * brightness * (1 - saturation * Math.max(0, Math.min(k, 4 - k, 1)))
    }))
  })
}

async function readText(extension: string, text: string): Promise<unknown> {
  if (extension === 'json') return JSON.parse(text)?.colors
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (extension === 'gpl') {
    check(lines.shift() === 'GIMP Palette')
    return lines.filter(line => !/^(#|Name:|Columns:)/.test(line)).map(line => {
      const match = /^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s|$)/.exec(line)
      check(match)
      return rgb(...match.slice(1).map(Number))
    })
  }
  if (extension === 'txt') {
    return lines.filter(line => !line.startsWith(';')).map(line => {
      check(/^ff[\da-f]{6}$/i.test(line))
      return '#' + line.slice(2)
    })
  }
  // Match the app's code templates as plain text. Never execute imported JS.
  check(extension === 'css' || extension === 'scss' || extension === 'js')
  const colors = text.match(/#[\da-f]{6}/gi) ?? []
  check(colors.length <= MAX_COLORS)
  const template = await exportPalette(colors, extension === 'js' ? 'tailwind' : extension)
  check(text.replaceAll('\r\n', '\n').trim() === template)
  return colors
}

export async function importSwatches(file: File): Promise<string[]> {
  check(file.size <= 1024 * 1024)
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const buffer = await file.arrayBuffer()
  const view = new DataView(buffer)
  let colors: unknown
  switch (extension) {
    case 'ase': colors = readAse(view); break
    case 'aco': colors = readAco(view); break
    case 'swatches': colors = readSwatches(view); break
    default: colors = await readText(extension, new TextDecoder('utf-8', { fatal: true }).decode(buffer))
  }
  check(Array.isArray(colors) && colors.length > 0 && colors.length <= MAX_COLORS)
  return colors.map(color => {
    check(typeof color === 'string' && /^#[\da-f]{6}$/i.test(color))
    return color.toLowerCase()
  })
}
