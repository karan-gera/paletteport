import { reportStorageFailure } from './preferences'

export type SavedPalette = {
  id: string
  name: string
  colors: string[]
  savedAt: string
  tags: string[]
  collection?: string
}

export type PaletteCollection = {
  name: string
  createdAt: string
}

export type PaletteHistorySnapshot = {
  colors: string[]
  ids: string[]
}

const STORAGE_KEY = 'color-palette:saved'
const COLLECTIONS_KEY = 'color-palette:collections'
const HISTORY_KEY = 'color-palette:history'
const MAX_HISTORY_ENTRIES = 2048
const SESSION_TIMEOUT_MS = 8 * 60 * 60 * 1000

function palette(value: unknown): SavedPalette | null {
  if (!value || typeof value !== 'object') return null
  const p = value as SavedPalette
  if (typeof p.id !== 'string' || !p.id.trim() || typeof p.name !== 'string'
    || typeof p.savedAt !== 'string'
    || !Array.isArray(p.colors) || !p.colors.every(c => typeof c === 'string' && /^#(?:[a-f0-9]{3}){1,2}$/i.test(c))
    || (p.collection !== undefined && typeof p.collection !== 'string')
    || (p.tags !== undefined && (!Array.isArray(p.tags) || !p.tags.every(t => typeof t === 'string')))) return null
  const colors = p.colors.map(color => color.length === 4
    ? '#' + color.slice(1).replace(/./g, '$&$&').toLowerCase()
    : color)
  return { ...p, colors, tags: p.tags ?? [] }
}

function collection(value: unknown): PaletteCollection | null {
  if (!value || typeof value !== 'object') return null
  const c = value as PaletteCollection
  return typeof c.name === 'string' && c.name.trim() && typeof c.createdAt === 'string' ? c : null
}

function validated<T>(values: unknown, parse: (v: unknown) => T | null, identity: (entry: T) => string) {
  const entries: T[] = []
  const seen = new Set<string>()
  if (!Array.isArray(values)) return { entries, damaged: true }
  for (const value of values) {
    const entry = parse(value)
    if (!entry || seen.has(identity(entry))) continue
    seen.add(identity(entry))
    entries.push(entry)
  }
  return { entries, damaged: entries.length !== values.length }
}

const palettesFrom = (values: unknown) => validated(values, palette, p => p.id)
const collectionsFrom = (values: unknown) => validated(values, collection, c => c.name)

function decode(raw: string | null) {
  if (raw === null) return []
  try { return JSON.parse(raw) as unknown } catch { return null }
}

function readLibrary(strict = false) {
  const saved = localStorage.getItem(STORAGE_KEY)
  const groups = localStorage.getItem(COLLECTIONS_KEY)
  const palettes = palettesFrom(decode(saved))
  const collections = collectionsFrom(decode(groups))
  const issue = palettes.damaged && saved !== null
    ? { area: 'palettes' as const, raw: saved, retained: palettes.entries.length }
    : collections.damaged && groups !== null
      ? { area: 'collections' as const, raw: groups, retained: collections.entries.length }
      : null
  if (strict && issue) throw new Error('unreadable library data. open the library to recover it.')
  return { palettes: palettes.entries, collections: collections.entries, issue }
}

export function getLibraryIssue() {
  try { return readLibrary().issue } catch { return { area: 'blocked' as const } }
}

export type LibraryDamage = Extract<ReturnType<typeof getLibraryIssue>, { raw: string }>

export function resetDamagedRecords(expected: LibraryDamage) {
  const library = readLibrary()
  const issue = library.issue
  if (!issue || issue.area !== expected.area || issue.raw !== expected.raw) {
    throw new Error('library changed. reopen and review it before resetting.')
  }
  const key = issue.area === 'palettes' ? STORAGE_KEY : COLLECTIONS_KEY
  const retained = library[issue.area]
  if (retained.length) localStorage.setItem(key, JSON.stringify(retained))
  else localStorage.removeItem(key)
}

export function getSavedPalettes(): SavedPalette[] {
  try { return palettesFrom(decode(localStorage.getItem(STORAGE_KEY))).entries } catch { return [] }
}

function write(palettes: SavedPalette[]): void {
  if (palettesFrom(palettes).damaged) throw new Error('invalid palette data')
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(palettes))
  } catch (e) {
    throw new Error('could not save palettes. check browser storage and retry.', { cause: e })
  }
}

export function savePalette(colors: string[], name?: string, tags?: string[], collection?: string): SavedPalette {
  const palettes = readLibrary(true).palettes
  const id = crypto.randomUUID()
  const saved: SavedPalette = {
    id,
    name: name ?? `Palette ${new Date().toLocaleString()}`,
    colors: [...colors],
    savedAt: new Date().toISOString(),
    tags: tags ?? [],
    ...(collection ? { collection } : {}),
  }
  palettes.push(saved)
  write(palettes)
  return saved
}

export function updatePalette(id: string, updates: Partial<Pick<SavedPalette, 'name' | 'tags' | 'collection'>>): void {
  const palettes = readLibrary(true).palettes.map((p) =>
    p.id === id ? { ...p, ...updates } : p
  )
  write(palettes)
}

export function getAllTags(): string[] {
  const all = getSavedPalettes().flatMap((p) => p.tags)
  return [...new Set(all)].sort()
}

export function removePalette(id: string): void {
  const palettes = readLibrary(true).palettes.filter((p) => p.id !== id)
  write(palettes)
}

export function setAllPalettes(next: SavedPalette[]): void {
  readLibrary(true)
  write(next)
}

// ─── Collections ───────────────────────────────────────────────────────────

export function getCollections(): PaletteCollection[] {
  try { return collectionsFrom(decode(localStorage.getItem(COLLECTIONS_KEY))).entries } catch { return [] }
}

function writeCollections(collections: PaletteCollection[]): void {
  if (collectionsFrom(collections).damaged) throw new Error('invalid collection data')
  try {
    localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collections))
  } catch (e) {
    throw new Error('could not save collections. check browser storage and retry.', { cause: e })
  }
}

export function saveCollection(name: string): PaletteCollection | null {
  const collections = readLibrary(true).collections
  if (collections.some((c) => c.name === name)) return null
  const collection: PaletteCollection = {
    name,
    createdAt: new Date().toISOString(),
  }
  collections.push(collection)
  writeCollections(collections)
  return collection
}

// Restore the original collection list if the second write fails.
function writeLibrary(palettes: SavedPalette[], collections: PaletteCollection[]) {
  const original = localStorage.getItem(COLLECTIONS_KEY)
  writeCollections(collections)
  try {
    write(palettes)
  } catch (error) {
    if (original === null) localStorage.removeItem(COLLECTIONS_KEY)
    else localStorage.setItem(COLLECTIONS_KEY, original)
    throw error
  }
}

export function renameCollection(oldName: string, newName: string): boolean {
  const { collections, palettes } = readLibrary(true)
  if (collections.some((c) => c.name === newName)) return false
  const renamed = collections.map((c) =>
    c.name === oldName ? { ...c, name: newName } : c
  )
  const updated = palettes.map((p) =>
    p.collection === oldName ? { ...p, collection: newName } : p
  )
  writeLibrary(updated, renamed)
  return true
}

export function removeCollection(name: string): void {
  const { collections, palettes } = readLibrary(true)
  const remaining = collections.filter((c) => c.name !== name)
  const updated = palettes.map((p) =>
    p.collection === name ? { ...p, collection: undefined } : p
  )
  writeLibrary(updated, remaining)
}

function isHistorySnapshot(value: unknown): value is PaletteHistorySnapshot {
  if (!value || typeof value !== 'object') return false
  const { colors, ids } = value as PaletteHistorySnapshot
  return Array.isArray(colors)
    && colors.every(color => typeof color === 'string')
    && Array.isArray(ids)
    && ids.length === colors.length
    && ids.every(id => typeof id === 'string' && id.length > 0)
    && new Set(ids).size === ids.length
}

function migrateLegacyHistory(history: unknown[]): PaletteHistorySnapshot[] {
  const colors = history.filter((entry): entry is string[] =>
    Array.isArray(entry) && entry.every(color => typeof color === 'string')
  )
  const slotIds = Array.from(
    { length: Math.max(0, ...colors.map(entry => entry.length)) },
    () => crypto.randomUUID(),
  )
  return colors.map(entry => ({ colors: entry, ids: slotIds.slice(0, entry.length) }))
}

export function loadPersistedHistory(): { history: PaletteHistorySnapshot[]; index: number } | null {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return null
    const { version, history, index, savedAt } = parsed as {
      version: unknown
      history: unknown
      index: unknown
      savedAt: unknown
    }
    if (!Array.isArray(history) || typeof index !== 'number') return null
    if (version === 2 && !history.every(isHistorySnapshot)) return null
    const valid = version === 2
      ? history
      : migrateLegacyHistory(history)
    if (valid.length === 0) return null
    const expired = typeof savedAt !== 'number' || Date.now() - savedAt > SESSION_TIMEOUT_MS
    return { history: valid, index: expired ? -1 : Math.max(-1, Math.min(index, valid.length - 1)) }
  } catch {
    return null
  }
}

// useHistory replaces the array on edits and keeps it on cursor moves.
// Keep one serialized payload per session. Always write a fresh timestamp
// and cursor, even if another tab has replaced the stored history.
export function createHistoryWriter() {
  let previous: PaletteHistorySnapshot[] | undefined
  let payload = ''
  return (history: PaletteHistorySnapshot[], index: number): void => {
    if (history.length === 0) return
    try {
      const savedAt = Date.now()
      const trim = history.length - MAX_HISTORY_ENTRIES
      const cursor = trim > 0 ? Math.max(0, index - trim) : index
      if (history !== previous) {
        const capped = trim > 0 ? history.slice(trim) : history
        payload = JSON.stringify({ version: 2, history: capped, index: cursor, savedAt })
        previous = history
        localStorage.setItem(HISTORY_KEY, payload)
        return
      }
      // index and savedAt are the final two fields of the envelope above.
      const prefix = payload.slice(0, payload.lastIndexOf(',"index":'))
      localStorage.setItem(HISTORY_KEY, `${prefix},"index":${JSON.stringify(cursor)},"savedAt":${savedAt}}`)
    } catch (e) {
      reportStorageFailure()
      console.warn('[storage] Failed to persist history:', e)
    }
  }
}

export function persistHistory(history: PaletteHistorySnapshot[], index: number): void {
  createHistoryWriter()(history, index)
}

// Export/Import file format
export type PaletteExportFormat = {
  version: '1.0'
  exportedAt: string
  palettes: SavedPalette[]
  collections?: PaletteCollection[]
}

export function exportAllPalettes(): void {
  const { palettes, collections } = readLibrary(true)
  const exportData: PaletteExportFormat = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    palettes,
    ...(collections.length > 0 ? { collections } : {}),
  }
  
  download(JSON.stringify(exportData, null, 2), `color-palettes-${new Date().toISOString().split('T')[0]}.json`)
}

export function downloadRawBackup(issue: LibraryDamage) {
  download(issue.raw, `raw-${issue.area}.txt`, 'text/plain')
}

function download(data: string, filename: string, type = 'application/json') {
  const dataBlob = new Blob([data], { type })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(dataBlob)
  link.download = filename
  document.body.appendChild(link)
  try { link.click() } finally {
    document.body.removeChild(link)
    URL.revokeObjectURL(link.href)
  }
}

export type ImportedData = {
  skipped: number
  palettes: SavedPalette[]
  collections: PaletteCollection[]
}

export function importPalettesFromFile(file: File): Promise<ImportedData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string
        const data = JSON.parse(content) as unknown
        
        if (!data || typeof data !== 'object') {
          throw new Error('Invalid file format')
        }
        
        const exportData = data as PaletteExportFormat
        
        if (!exportData.version || !exportData.palettes || !Array.isArray(exportData.palettes)) {
          throw new Error('Invalid palette file format')
        }
        
        const groups = exportData.collections === undefined ? [] : exportData.collections
        if (!Array.isArray(groups)) throw new Error('invalid collections')
        const palettes = palettesFrom(exportData.palettes).entries
        const collections = collectionsFrom(groups).entries
        const skipped = exportData.palettes.length + groups.length - palettes.length - collections.length
        if (skipped && !palettes.length && !collections.length) throw new Error('no readable records')
        resolve({ palettes, collections, skipped })
      } catch (error) {
        reject(new Error(`Failed to parse palette file: ${error instanceof Error ? error.message : 'Unknown error'}`))
      }
    }
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'))
    }
    
    reader.readAsText(file)
  })
}

export function mergePalettes(
  importedPalettes: SavedPalette[],
  importedCollections: PaletteCollection[] = [],
): { imported: number; duplicates: number; collectionsImported: number } {
  const { palettes: existing, collections: existingCollections } = readLibrary(true)
  if (palettesFrom(importedPalettes).damaged || collectionsFrom(importedCollections).damaged) {
    throw new Error('invalid import data')
  }
  const existingIds = new Set(existing.map(p => p.id))
  
  let duplicateCount = 0
  let importedCount = 0
  
  const newPalettes = importedPalettes.filter(palette => {
    if (existingIds.has(palette.id)) {
      duplicateCount++
      return false
    } else {
      importedCount++
      return true
    }
  })
  
  const merged = [...existing, ...newPalettes]

  let collectionsImported = 0
  if (importedCollections.length > 0) {
    const existingNames = new Set(existingCollections.map(c => c.name))
    const newCollections = importedCollections.filter(c => !existingNames.has(c.name))
    if (newCollections.length > 0) {
      writeLibrary(merged, [...existingCollections, ...newCollections])
      collectionsImported = newCollections.length
    }
  }
  
  if (!collectionsImported && importedCount) write(merged)
  return { imported: importedCount, duplicates: duplicateCount, collectionsImported }
}
