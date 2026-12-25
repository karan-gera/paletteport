import type { SavedPalette } from './storage'

export function filterLibrary(palettes: SavedPalette[], search: string, collection: string | null,
  tags: string[], fading: Record<string, boolean> = {}) {
  const q = search.trim().toLowerCase()
  const matching = palettes.filter(p => {
    if (collection !== null && (collection === '__none__' ? !!p.collection : p.collection !== collection)) return false
    return !q || p.name.toLowerCase().includes(q) || p.tags.some(t => t.toLowerCase().includes(q))
  })
  return {
    filtered: matching.filter(p => !fading[p.id] && tags.every(t => p.tags.includes(t))),
    visibleTags: [...new Set(matching.flatMap(p => p.tags))].sort(),
  }
}
