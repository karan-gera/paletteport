import { hexToRgb } from '@/helpers/colorTheory'
import { decodePaletteFromUrl, encodePaletteToUrl } from '@/helpers/urlShare'
import { afterEach, expect, it, vi } from 'vitest'
import {
  getSavedPalettes, savePalette, removePalette, updatePalette, setAllPalettes,
  saveCollection, renameCollection, removeCollection, mergePalettes, exportAllPalettes,
  importPalettesFromFile, downloadRawBackup, getLibraryIssue, resetDamagedRecords,
} from '@/helpers/storage'

const saved = 'color-palette:saved'
const collections = 'color-palette:collections'
const good = { id: 'a', name: 'a', colors: ['#112233'], savedAt: '', tags: ['tag'] }

afterEach(() => vi.restoreAllMocks())

it.each([{ tags: 'lost' }, { tags: [4] }, { name: null }, { colors: [null] },
  { colors: ['#nope'] }, { collection: {} }, { savedAt: 0 }, { id: '' }, { id: 'a' }])(
  'protects mixed records containing %j from every palette mutation', fields => {
    const raw = JSON.stringify([good, { ...good, id: 'b', ...fields }])
    localStorage.setItem(saved, raw)
    const writes = vi.spyOn(Storage.prototype, 'setItem')
    for (const mutate of [
      () => savePalette(['#123456']), () => removePalette('a'),
      () => updatePalette('a', { name: 'changed' }), () => setAllPalettes([]),
      () => mergePalettes([good]), () => renameCollection('work', 'art'),
      () => removeCollection('work'), exportAllPalettes,
    ]) expect(mutate).toThrow()
    expect(writes).not.toHaveBeenCalled()
    expect(getSavedPalettes()).toEqual([good])
    expect(localStorage.getItem(saved)).toBe(raw)
  })

function damage() {
  const issue = getLibraryIssue()
  if (!issue || issue.area === 'blocked') throw new Error('expected damaged data')
  return issue
}

it('repairs one list at a time, retaining valid records and unrelated storage', () => {
  const raw = '  [' + JSON.stringify(good) + ',null] '
  localStorage.setItem(saved, raw)
  localStorage.setItem(collections, '{')
  localStorage.setItem('color-palette:history', 'untouched')
  expect(damage()).toEqual({ area: 'palettes', raw, retained: 1 })
  resetDamagedRecords(damage())
  expect(getSavedPalettes()).toEqual([good])
  expect(localStorage.getItem(collections)).toBe('{')
  expect(damage().area).toBe('collections')
  resetDamagedRecords(damage())
  expect(localStorage.getItem(collections)).toBeNull()
  expect(getLibraryIssue()).toBeNull()
  expect(localStorage.getItem('color-palette:history')).toBe('untouched')
  savePalette(['#123456'])
  expect(getSavedPalettes()).toHaveLength(2)
})

it('rejects stale reset confirmation even if replacement data is also damaged', () => {
  localStorage.setItem(saved, '{')
  const previous = damage()
  localStorage.setItem(saved, '[')
  expect(() => resetDamagedRecords(previous)).toThrow('changed')
  expect(localStorage.getItem(saved)).toBe('[')
})

it('keeps damaged collections intact on save, import, edit and quota failure', () => {
  const group = { name: 'art', createdAt: '' }
  const raw = JSON.stringify([group, group, { name: 'bad', createdAt: [] }])
  localStorage.setItem(collections, raw)
  for (const mutate of [
    () => savePalette(good.colors), () => saveCollection('more'), () => mergePalettes([good]),
    () => renameCollection('art', 'work'), () => removeCollection('art'),
  ]) expect(mutate).toThrow()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('quota') })
  expect(() => resetDamagedRecords(damage())).toThrow('quota')
  expect(localStorage.getItem(collections)).toBe(raw)
  expect(localStorage.getItem(saved)).toBeNull()
  resetDamagedRecords(damage())
  expect(localStorage.getItem(collections)).toBe(JSON.stringify([group]))
})

it('distinguishes blocked storage from corruption and refuses reset', () => {
  localStorage.setItem(saved, 'bad')
  const previous = damage()
  const mock = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
  expect(getLibraryIssue()).toEqual({ area: 'blocked' })
  expect(() => resetDamagedRecords(previous)).toThrow('blocked')
  mock.mockRestore()
  expect(localStorage.getItem(saved)).toBe('bad')
})

it('reports skipped records on import and rejects entirely unreadable files', async () => {
  const file = (palettes: unknown[]) => new File([JSON.stringify({ version: '1.0', palettes })], 'data.json')
  const imported = await importPalettesFromFile(file([good, good, { ...good, id: 'b', tags: [1] }]))
  expect(imported.skipped).toBe(2)
  expect(imported.palettes).toEqual([good])
  await expect(importPalettesFromFile(file([null]))).rejects.toThrow('no readable')
  expect(() => mergePalettes([{ ...good, colors: ['invalid'] }])).toThrow()
  expect(localStorage.getItem(saved)).toBeNull()
})

it('rolls back new collections when a combined import runs out of space', () => {
  const write = Storage.prototype.setItem
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === saved) throw new Error('quota')
    write.call(this, key, value)
  })
  expect(() => mergePalettes([good], [{ name: 'art', createdAt: '' }])).toThrow('could not save')
  expect(localStorage.getItem(collections)).toBeNull()
  expect(localStorage.getItem(saved)).toBeNull()
})

it('downloads only the affected raw text without normalizing it or writing to storage', async () => {
  const raw = '  [invalid ☀\n'
  localStorage.setItem(collections, raw)
  const createObjectURL = vi.fn<(blob: Blob) => string>().mockReturnValue('blob:raw')
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', { createObjectURL, revokeObjectURL })
  try {
    let filename = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      filename = this.download
    })
    downloadRawBackup(damage())
    expect(filename).toBe('raw-collections.txt')
    const text = await new Promise(resolve => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsText(createObjectURL.mock.calls[0][0])
    })
    expect(text).toBe(raw)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:raw')
    expect(localStorage.getItem(collections)).toBe(raw)
  } finally { vi.unstubAllGlobals() }
})

it('expands legacy and imported shorthand for rgb conversion and share links without rewriting the source', async () => {
  const legacy = { ...good, colors: ['#fff', '#A3f', '#123456'] }
  const raw = JSON.stringify([legacy])
  localStorage.setItem(saved, raw)
  const file = new File([JSON.stringify({ version: '1.0', palettes: [legacy] })], 'legacy.json')
  const imported = await importPalettesFromFile(file)
  const originalUrl = window.location.href
  try {
    for (const { colors } of [getSavedPalettes()[0], imported.palettes[0]]) {
      expect(colors).toEqual(['#ffffff', '#aa33ff', '#123456'])
      expect(hexToRgb(colors[0])).toEqual({ r: 255, g: 255, b: 255 })
      window.history.replaceState({}, '', encodePaletteToUrl(colors, [true, false, true]))
      expect(decodePaletteFromUrl()).toEqual({ colors, lockedStates: [true, false, true] })
    }
  } finally { window.history.replaceState({}, '', originalUrl) }
  expect(localStorage.getItem(saved)).toBe(raw)
  localStorage.setItem(saved, JSON.stringify([legacy, null]))
  expect(damage().raw).toBe(JSON.stringify([legacy, null]))
})
