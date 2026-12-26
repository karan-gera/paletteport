import { describe, expect, it } from 'vitest'
import {
  getCollections, getSavedPalettes, mergePalettes, renameCollection, saveCollection, savePalette,
} from '../../helpers/storage'

const timestamp = '2026-01-01T00:00:00.000Z'
const collections = [{ name: 'batch', createdAt: timestamp }]
const palettes = Array.from({ length: 4096 }, (_, i) => ({
  id: 'batch-' + i,
  name: 'palette ' + i,
  savedAt: timestamp,
  colors: ['#112233', '#445566', '#778899'],
  collection: 'batch',
  tags: ['tag-' + i % 16],
}))

describe('large library imports', () => {
  it('preserves every record across overlapping imports and a bulk collection rename', () => {
    mergePalettes(palettes.slice(0, 3072), collections)
    expect(mergePalettes(palettes, collections)).toEqual({
      imported: 1024, duplicates: 3072, collectionsImported: 0,
    })
    expect(renameCollection('batch', 'renamed')).toBe(true)
    expect(getCollections()).toEqual([{ ...collections[0], name: 'renamed' }])
    expect(getSavedPalettes()).toEqual(palettes.map(p => ({ ...p, collection: 'renamed' })))
  })

  it('rolls back collections on quota exhaustion and accepts a smaller retry', () => {
    const original = saveCollection('original')
    const saved = savePalette(['#abcdef'], 'existing', [], 'original')
    // Exceed jsdom's 5,000,000 code unit quota on the second write.
    const oversized = palettes.map(p => ({ ...p, name: p.name.padEnd(1300, 'x') }))
    expect(() => mergePalettes(oversized, collections)).toThrow(/save palettes/)
    expect(getCollections()).toEqual([original])
    expect(getSavedPalettes()).toEqual([saved])
    expect(mergePalettes(palettes, collections)).toEqual({
      imported: palettes.length, duplicates: 0, collectionsImported: 1,
    })
    expect(getCollections()).toEqual([original, ...collections])
    expect(getSavedPalettes()).toEqual([saved, ...palettes])
  })
})
