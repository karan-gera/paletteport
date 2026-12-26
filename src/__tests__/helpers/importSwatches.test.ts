import { describe, expect, it } from 'vitest'
import { EXPORT_FORMATS, exportPalette } from '@/helpers/exportFormats'
import { importSwatches } from '@/helpers/importSwatches'

describe('importSwatches', () => {
  const colors = ['#000000', '#ffffff', '#010203', '#feee12', '#abcdef', '#fa00fc', '#010203']
  it.each(EXPORT_FORMATS)('preserves order and duplicates through $value', async ({ value, extension }) => {
    const file = new File([await exportPalette(colors, value)], 'palette.' + extension.toUpperCase())
    expect(await importSwatches(file)).toEqual(colors)
    if (extension === 'gpl') return // swatch labels are optional
    const truncated = new File([file.slice(0, -2)], file.name)
    await expect(importSwatches(truncated)).rejects.toThrow()
  })

  it.each([
    ['ase', 'invalid color type', (bytes: Uint8Array) => { bytes[bytes.length - 1] = 3 }],
    ['aco', 'missing name terminator', (bytes: Uint8Array) => { bytes[bytes.length - 1] = 1 }],
    ['procreate', 'empty end directory', (bytes: Uint8Array) => { bytes.fill(0, -18) }],
    ['procreate', 'incorrect central checksum', (bytes: Uint8Array) => { bytes[bytes.length - 65] ^= 1 }],
  ] as const)('rejects %s with %s', async (format, _, corrupt) => {
    const blob = await exportPalette(colors, format) as Blob
    const bytes = new Uint8Array(await blob.arrayBuffer())
    corrupt(bytes)
    const extension = format === 'procreate' ? 'swatches' : format
    await expect(importSwatches(new File([bytes], 'palette.' + extension))).rejects.toThrow()
  })

  it.each([
    ['json', '{"colors":[]}'],
    ['json', '{"colors":["#ffffff",false]}'],
    ['json', JSON.stringify({ colors: Array(11).fill('#ffffff') })],
    ['gpl', 'GIMP Palette\n0 0 256'],
    ['txt', 'ff123456\n00123456'],
    ['js', "alert('#123456')"],
    ['exe', 'ff123456'],
    ['json', ' '.repeat(1024 * 1024) + '{"colors":["#abcdef"]}'],
  ])('rejects invalid %s without returning partial results', async (ext, text) => {
    await expect(importSwatches(new File([text], 'palette.' + ext))).rejects.toThrow()
  })
})
