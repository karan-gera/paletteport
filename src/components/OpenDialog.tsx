import { filterLibrary } from '@/helpers/paletteCollections'
import { useEffect, useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2, Download, Upload, Pencil, Check, Plus, XIcon, ChevronUp, ChevronDown } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import DialogKeyboardHints from './DialogKeyboardHints'
import NotificationModal from './NotificationModal'
import TagPillInput from './TagPillInput'
import type { SavedPalette, PaletteCollection } from '@/helpers/storage'
import {
  downloadRawBackup,
  getLibraryIssue,
  resetDamagedRecords,
  exportAllPalettes,
  importPalettesFromFile,
  mergePalettes,
  updatePalette,
  saveCollection,
  renameCollection,
  removeCollection,
  getAllTags,
} from '@/helpers/storage'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

type OpenDialogProps = {
  palettes: SavedPalette[]
  collections: PaletteCollection[]
  onCancel: () => void
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onPalettesUpdated: () => void
  onCollectionsUpdated: () => void
}

const HINTS = [
  { key: '↑↓', label: 'navigate' },
  { key: 'Enter', label: 'load' },
  { key: 'Del', label: 'delete' },
  { key: 'Esc', label: 'close' },
]

const EMPTY_HINTS = [
  { key: 'Esc', label: 'close' },
]

export default function OpenDialog({
  palettes,
  collections,
  onCancel,
  onSelect,
  onRemove,
  onPalettesUpdated,
  onCollectionsUpdated,
}: OpenDialogProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const [issue, setIssue] = useState(getLibraryIssue)
  const [fading, setFading] = useState<Record<string, boolean>>({})
  const [showNotification, setShowNotification] = useState(false)
  const [notificationMessage, setNotificationMessage] = useState('')

  // Filter state
  const [search, setSearch] = useState('')
  const [activeCollection, setActiveCollection] = useState<string | null>(null) // null = All
  const [activeTagFilters, setActiveTagFilters] = useState<string[]>([])

  // Collection editing state
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')
  const [renamingCollection, setRenamingCollection] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [pendingDeleteCollection, setPendingDeleteCollection] = useState<string | null>(null)

  // Palette inline edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editTags, setEditTags] = useState<string[]>([])
  const [editCollection, setEditCollection] = useState<string>('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  // Scroll indicators
  const [canScrollUp, setCanScrollUp] = useState(false)
  const [canScrollDown, setCanScrollDown] = useState(false)

  const updateScrollIndicators = useCallback(() => {
    const el = listRef.current
    if (!el) { setCanScrollUp(false); setCanScrollDown(false); return }
    const { scrollTop, scrollHeight, clientHeight } = el
    setCanScrollUp(scrollTop > 1)
    setCanScrollDown(scrollTop + clientHeight < scrollHeight - 1)
  }, [])

  // Derived filtered list
  const { filtered, visibleTags } = filterLibrary(palettes, search, activeCollection, activeTagFilters, fading)

  useEffect(() => {
    if (editingId && !filtered.some(p => p.id === editingId)) setEditingId(null)
  }, [editingId, filtered])

  // Prune stale tag filters when switching collections
  useEffect(() => {
    if (activeTagFilters.length === 0) return
    const pruned = activeTagFilters.filter((t) => visibleTags.includes(t))
    if (pruned.length !== activeTagFilters.length) setActiveTagFilters(pruned)
  }, [activeCollection]) // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard nav for list
  const [selectedIndex, setSelectedIndex] = useState(0)
  const tagFilterKey = activeTagFilters.join(',')
  useEffect(() => { setSelectedIndex(0) }, [search, activeCollection, tagFilterKey])

  const storageError = useCallback(() => {
    const problem = getLibraryIssue()
    if (problem) {
      setIssue(problem)
      return
    }
    setNotificationMessage('could not access saved palettes. check browser storage and retry.')
    setShowNotification(true)
  }, [])

  const handleDelete = useCallback((id: string) => {
    if (prefersReducedMotion) {
      try { onRemove(id) } catch { storageError(); return }
      setSelectedIndex((i) => Math.max(0, i > 0 ? i - 1 : 0))
      return
    }

    setFading((prev) => ({ ...prev, [id]: true }))
    setTimeout(() => {
      setFading((prev) => { const next = { ...prev }; delete next[id]; return next })
      try { onRemove(id) } catch { storageError(); return }
      setSelectedIndex((i) => Math.max(0, i > 0 ? i - 1 : 0))
    }, 200)
  }, [onRemove, prefersReducedMotion, storageError])

  const handleNavigation = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!filtered.length || editingId || pendingDeleteCollection || showNotification) return
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setSelectedIndex(i => Math.max(0, Math.min(filtered.length - 1, i + step)))
    }
  }

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || editingId || pendingDeleteCollection || showNotification) return
    handleNavigation(event)
    const selected = filtered[selectedIndex]
    switch (event.key) {
      case 'Enter':
        event.preventDefault()
        if (selected) onSelect(selected.id)
        break
      case 'Delete':
      case 'Backspace':
        event.preventDefault()
        if (selected && !event.repeat) handleDelete(selected.id)
        break
    }
  }

  // Scroll selected into view
  useEffect(() => {
    if (listRef.current && filtered.length > 0) {
      const items = listRef.current.querySelectorAll('[data-palette-item]')
      const el = items[selectedIndex] as HTMLElement
      if (el) el.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion ? 'instant' : 'smooth' })
    }
  }, [selectedIndex, filtered.length, prefersReducedMotion])

  // Re-check scroll indicators when content changes
  useEffect(() => {
    const timer = setTimeout(updateScrollIndicators, 50)
    return () => clearTimeout(timer)
  }, [filtered.length, updateScrollIndicators])

  const handleExportAll = () => { try { exportAllPalettes() } catch { storageError() } }
  const handleImportClick = () => { fileInputRef.current?.click() }

  const handleFileImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const imported = await importPalettesFromFile(file)
      const result = mergePalettes(imported.palettes, imported.collections)
      onPalettesUpdated()
      if (result.collectionsImported > 0) onCollectionsUpdated()
      let message = `${result.imported} palettes imported`
      if (imported.skipped) message += ` · ${imported.skipped} invalid or duplicate records skipped`
      if (result.duplicates > 0) message += ` (${result.duplicates} duplicate${result.duplicates > 1 ? 's' : ''} skipped)`
      if (result.collectionsImported > 0) message += ` · ${result.collectionsImported} collection${result.collectionsImported > 1 ? 's' : ''} added`
      setNotificationMessage(message)
      setShowNotification(true)
    } catch (error) {
      setIssue(getLibraryIssue())
      setNotificationMessage(error instanceof Error && error.message.startsWith('could not save')
        ? 'import failed. check browser storage and retry.'
        : 'import failed. check the palette file and try again.')
      setShowNotification(true)
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Inline edit handlers
  const startEdit = (p: SavedPalette) => {
    setEditingId(p.id)
    setEditName(p.name)
    setEditTags([...p.tags])
    setEditCollection(p.collection ?? '')
  }

  const commitEdit = (id: string) => {
    try {
      updatePalette(id, {
        ...(editName.trim() ? { name: editName.trim() } : {}),
        tags: editTags,
        collection: editCollection || undefined,
      })
    } catch { storageError(); return }
    onPalettesUpdated()
    setEditingId(null)
  }

  const cancelEdit = () => { setEditingId(null) }

  // Collection handlers
  const commitNewCollection = () => {
    const name = newCollectionName.trim()
    if (name) {
      try {
        const result = saveCollection(name)
        if (result) {
          onCollectionsUpdated()
        } else {
          setNotificationMessage(`collection "${name}" already exists`)
          setShowNotification(true)
        }
      } catch { storageError(); return }
    }
    setCreatingCollection(false)
    setNewCollectionName('')
  }

  const commitRename = (oldName: string) => {
    const newName = renameValue.trim()
    if (newName && newName !== oldName) {
      try {
        const ok = renameCollection(oldName, newName)
        if (ok) {
          onCollectionsUpdated()
          onPalettesUpdated()
          if (activeCollection === oldName) setActiveCollection(newName)
        } else {
          setNotificationMessage(`collection "${newName}" already exists`)
          setShowNotification(true)
        }
      } catch { storageError(); return }
    }
    setRenamingCollection(null)
    setRenameValue('')
  }

  const confirmDeleteCollection = () => {
    if (!pendingDeleteCollection) return
    try {
      removeCollection(pendingDeleteCollection)
    } catch { storageError(); return }
    onCollectionsUpdated()
    onPalettesUpdated()
    if (activeCollection === pendingDeleteCollection) setActiveCollection(null)
    setPendingDeleteCollection(null)
  }

  if (issue) {
    return (
      <RecoveryDialog
        issue={issue}
        onCancel={onCancel}
        onRefresh={() => {
          onPalettesUpdated()
          onCollectionsUpdated()
          setIssue(getLibraryIssue())
          setShowNotification(false)
          setPendingDeleteCollection(null)
          setEditingId(null)
          setActiveCollection(null)
          setActiveTagFilters([])
          setSearch('')
        }}
      />
    )
  }

  const allTags = getAllTags()

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onCancel()}>
        <DialogContent className="sm:max-w-xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-mono lowercase">open palette</DialogTitle>
            <DialogDescription className="sr-only">
              search, filter, edit, import, or load a saved palette.
            </DialogDescription>
          </DialogHeader>

          {palettes.length > 0 && (
          <>
          {/* Search */}
          <div className="relative">
            <Input
              aria-label="search palettes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="search by name or tag"
              className={`font-mono text-sm ${search ? 'pr-8' : ''}`}
            />
            {search && (
              <button
                type="button"
                aria-label="clear search"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>

          {/* Collection tabs */}
          <div className="flex flex-wrap items-center gap-1 -mx-1 px-1">
            {/* All tab */}
            <button
              type="button"
              onKeyDown={handleNavigation}
              aria-pressed={activeCollection === null}
              onClick={() => setActiveCollection(null)}
              className={`px-2.5 py-1 rounded-sm font-mono text-xs transition-colors ${
                activeCollection === null
                  ? 'bg-foreground text-background'
                  : 'hover:bg-accent text-muted-foreground hover:text-foreground'
              }`}
            >
              all
            </button>

            {/* Uncategorized tab (only if some palettes have no collection) */}
            {palettes.some((p) => !p.collection) && collections.length > 0 && (
              <button
                type="button"
                onKeyDown={handleNavigation}
                aria-pressed={activeCollection === '__none__'}
                onClick={() => setActiveCollection('__none__')}
                className={`px-2.5 py-1 rounded-sm font-mono text-xs transition-colors ${
                  activeCollection === '__none__'
                    ? 'bg-foreground text-background'
                    : 'hover:bg-accent text-muted-foreground hover:text-foreground'
                }`}
              >
                uncategorized
              </button>
            )}

            {/* Collection tabs */}
            {collections.map((c) => {
              const isActive = activeCollection === c.name
              return renamingCollection === c.name ? (
                <input
                  key={c.name}
                  aria-label={`rename ${c.name} collection`}
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commitRename(c.name) }
                    if (e.key === 'Escape') { e.stopPropagation(); setRenamingCollection(null) }
                  }}
                  onBlur={() => commitRename(c.name)}
                  autoFocus
                  className="px-2 py-1 rounded-sm font-mono text-xs border border-input bg-background outline-none w-24"
                />
              ) : (
                <span
                  key={c.name}
                  className={`inline-flex items-stretch rounded-sm font-mono text-xs transition-colors ${
                    isActive
                      ? 'bg-foreground text-background'
                      : 'hover:bg-accent text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <button
                    type="button"
                    onKeyDown={handleNavigation}
                    aria-pressed={isActive}
                    onClick={() => setActiveCollection(c.name)}
                    onDoubleClick={() => { setRenamingCollection(c.name); setRenameValue(c.name) }}
                    className="pl-2.5 pr-1 py-1 rounded-l-sm"
                  >
                    {c.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`delete ${c.name} collection`}
                    onClick={(e) => { e.stopPropagation(); setPendingDeleteCollection(c.name) }}
                    className={`pl-1 pr-1.5 py-1 rounded-r-sm transition-colors ${
                      isActive
                        ? 'hover:bg-background/20'
                        : 'hover:bg-foreground/10'
                    }`}
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </span>
              )
            })}

            {/* New collection */}
            {creatingCollection ? (
              <input
                aria-label="new collection name"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commitNewCollection() }
                  if (e.key === 'Escape') { e.stopPropagation(); setCreatingCollection(false); setNewCollectionName('') }
                }}
                onBlur={commitNewCollection}
                autoFocus
                placeholder="collection name"
                className="px-2 py-1 rounded-sm font-mono text-xs border border-input bg-background outline-none w-32"
              />
            ) : (
              <button
                type="button"
                onClick={() => setCreatingCollection(true)}
                className="px-2 py-1 rounded-sm font-mono text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex items-center gap-1"
              >
                <Plus className="size-3" />
                new
              </button>
            )}
          </div>
          </>
          )}

          {/* Animated body: tags + palette list */}
          <motion.div
            layout={!prefersReducedMotion}
            transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 36 }}
            className="grid min-h-min overflow-hidden"
          >
            {/* Tag filter chips — no inner AnimatePresence; the outer layout handles height */}
            {visibleTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pb-4">
                {visibleTags.map((tag) => {
                  const active = activeTagFilters.includes(tag)
                  return (
                    <button
                      key={tag}
                      type="button"
                      onKeyDown={handleNavigation}
                      aria-pressed={active}
                      onClick={() =>
                        setActiveTagFilters((prev) =>
                          active ? prev.filter((t) => t !== tag) : [...prev, tag]
                        )
                      }
                      className={`px-2 py-0.5 rounded-sm font-mono text-xs border transition-colors ${
                        active
                          ? 'bg-foreground text-background border-foreground'
                          : 'border-border text-muted-foreground hover:border-foreground hover:text-foreground'
                      }`}
                    >
                      {tag}
                      {active && <span className="ml-1 opacity-60">×</span>}
                    </button>
                  )
                })}
                {activeTagFilters.length > 1 && (
                  <button
                    type="button"
                    onKeyDown={handleNavigation}
                    onClick={() => setActiveTagFilters([])}
                    className="px-2 py-0.5 rounded-sm font-mono text-xs border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-foreground transition-colors"
                  >
                    clear tags
                  </button>
                )}
              </div>
            )}

            {/* Palette list with scroll indicators */}
            <div className="relative">
              <div
                className={`absolute top-0.5 inset-x-0.5 h-8 bg-gradient-to-b from-background to-transparent pointer-events-none z-10 flex items-start justify-center pt-1 transition-opacity duration-200 ${
                  canScrollUp ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <ChevronUp className="size-4 text-muted-foreground" />
              </div>

              <div
                ref={listRef}
                role="region"
                aria-label="saved palettes"
                tabIndex={filtered.length ? 0 : -1}
                onKeyDown={handleListKeyDown}
                onScroll={updateScrollIndicators}
                className="max-h-[40vh] overflow-y-auto scrollbar-none px-2 py-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground"
              >
                <span className="sr-only" aria-live="polite">
                  {filtered[selectedIndex] && `selected ${filtered[selectedIndex].name}, ${selectedIndex + 1} of ${filtered.length}`}
                </span>
                <AnimatePresence mode={prefersReducedMotion ? 'sync' : 'popLayout'} initial={false}>
                  {filtered.length === 0 ? (
                    <motion.p
                      key="empty"
                      initial={prefersReducedMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                      className="text-muted-foreground text-sm font-mono text-center py-8"
                    >
                      {palettes.length === 0 ? 'no saved palettes' : 'no results'}
                    </motion.p>
                  ) : (
                  filtered.map((p, index) => (
                    <motion.div
                      key={p.id}
                      data-palette-item
                      layout={!prefersReducedMotion}
                      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.97 }}
                      animate={{ opacity: fading[p.id] ? 0 : 1, scale: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.97 }}
                      transition={prefersReducedMotion ? { duration: 0 } : {
                        layout: { type: 'spring', stiffness: 400, damping: 36 },
                        opacity: { duration: 0.15 },
                        scale: { duration: 0.15 },
                      }}
                      onClick={() => { listRef.current?.focus({ preventScroll: true }); setSelectedIndex(index); if (editingId !== p.id) cancelEdit() }}
                      className={`rounded-md border bg-card cursor-pointer mb-2 last:mb-0 ${
                        index === selectedIndex
                          ? 'ring-2 ring-ring border-ring'
                          : 'hover:border-muted-foreground/50'
                      }`}
                    >
                      {editingId === p.id ? (
                        /* Inline edit mode */
                        <div className="p-3 grid gap-2" onClick={(e) => e.stopPropagation()}>
                          <Input
                            aria-label={`name for ${p.name}`}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="palette name"
                            className="font-mono text-sm h-8"
                            autoFocus
                          />
                          <div role="group" aria-label={`tags for ${p.name}`} data-tag-pill-input>
                            <TagPillInput
                              tags={editTags}
                              onChange={setEditTags}
                              suggestions={allTags}
                              placeholder="add tag"
                            />
                          </div>
                          {collections.length > 0 && (
                            <select
                              aria-label={`collection for ${p.name}`}
                              value={editCollection}
                              onChange={(e) => setEditCollection(e.target.value)}
                              className="flex h-8 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs font-mono shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                            >
                              <option value="">no collection</option>
                              {collections.map((c) => (
                                <option key={c.name} value={c.name}>{c.name}</option>
                              ))}
                            </select>
                          )}
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={cancelEdit} className="font-mono lowercase text-xs h-7">
                              cancel
                            </Button>
                            <Button size="sm" onClick={() => commitEdit(p.id)} className="font-mono lowercase text-xs h-7">
                              <Check className="size-3 mr-1" />
                              done
                            </Button>
                          </div>
                        </div>
                      ) : (
                        /* Normal display mode */
                        <div className="flex items-center justify-between gap-3 p-3">
                          <div className="min-w-0 flex-1">
                            <div className="font-mono text-sm font-medium truncate">{p.name}</div>
                            <div className="text-xs text-muted-foreground font-mono">
                              {new Date(p.savedAt).toLocaleString()}
                            </div>
                            <div className="flex gap-1 mt-2 flex-wrap">
                              {p.colors.map((color, i) => (
                                <div
                                  key={i}
                                  className="cvd-color size-5 rounded-sm border"
                                  style={{ backgroundColor: color }}
                                  title={color}
                                />
                              ))}
                            </div>
                            {p.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {p.tags.map((tag) => (
                                  <span key={tag} className="px-1.5 py-0.5 rounded-sm bg-secondary text-secondary-foreground font-mono text-xs">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <Button
                              variant="outline"
                              size="icon-sm"
                              onClick={(e) => { e.stopPropagation(); startEdit(p) }}
                              aria-label={`edit ${p.name}`}
                              className="text-muted-foreground hover:text-foreground"
                              title="edit"
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => { e.stopPropagation(); onSelect(p.id) }}
                              className="font-mono lowercase"
                            >
                              load
                            </Button>
                            <Button
                              variant="outline"
                              size="icon-sm"
                              onClick={(e) => { e.stopPropagation(); handleDelete(p.id) }}
                              aria-label={`delete ${p.name}`}
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))
                )}
                </AnimatePresence>
              </div>

              <div
                className={`absolute bottom-0.5 inset-x-0.5 h-8 bg-gradient-to-t from-background to-transparent pointer-events-none z-10 flex items-end justify-center pb-1 transition-opacity duration-200 ${
                  canScrollDown ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <ChevronDown className="size-4 text-muted-foreground" />
              </div>
            </div>
          </motion.div>

          <DialogFooter className="border-t pt-4 mt-2">
            <div className="flex w-full justify-between">
              <div className="flex gap-2">
                {palettes.length > 0 && (
                  <Button variant="outline" size="sm" onClick={handleExportAll} className="font-mono lowercase">
                    <Download className="size-4" />
                    export
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={handleImportClick} className="font-mono lowercase">
                  <Upload className="size-4" />
                  import
                </Button>
              </div>
              <Button variant="outline" size="sm" onClick={onCancel} className="font-mono lowercase">
                close
              </Button>
            </div>
          </DialogFooter>

          <DialogKeyboardHints hints={filtered.length > 0 ? HINTS : EMPTY_HINTS} />

          <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileImport} className="hidden" />
        </DialogContent>
      </Dialog>

      {showNotification && (
        <NotificationModal message={notificationMessage} onClose={() => setShowNotification(false)} />
      )}

      {pendingDeleteCollection && (() => {
        const count = palettes.filter((p) => p.collection === pendingDeleteCollection).length
        return (
          <Dialog open onOpenChange={(open) => { if (!open) setPendingDeleteCollection(null) }}>
            <DialogContent className="sm:max-w-sm" showCloseButton={false}>
              <DialogHeader>
                <DialogTitle className="font-mono lowercase">delete collection</DialogTitle>
                <DialogDescription className="text-sm font-mono text-foreground">
                  {count > 0
                    ? <>delete <strong>{pendingDeleteCollection}</strong>? {count} palette{count !== 1 && 's'} in this collection will be moved to uncategorized.</>
                    : <>delete <strong>{pendingDeleteCollection}</strong>?</>
                  }
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setPendingDeleteCollection(null)} className="font-mono lowercase">
                  cancel
                </Button>
                <Button variant="destructive" size="sm" onClick={confirmDeleteCollection} className="font-mono lowercase">
                  delete
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )
      })()}
    </>
  )
}

function RecoveryDialog({ issue, onRefresh, onCancel }: {
  issue: NonNullable<ReturnType<typeof getLibraryIssue>>
  onRefresh: () => void
  onCancel: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')

  return (
    <Dialog open onOpenChange={open => !open && onCancel()}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto font-mono">
        <DialogHeader>
          <DialogTitle>open palette</DialogTitle>
          <DialogDescription>
            {issue.area === 'blocked'
              ? 'browser storage is unavailable. allow site storage and retry.'
              : <>some saved {issue.area} are unreadable. download a raw backup for manual repair before resetting.</>}
          </DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm">{error}</p>}
        {issue.area !== 'blocked' && (
          confirming ? (
            <>
              <p role="alert" className="text-sm">
                permanently delete unreadable or duplicate {issue.area}?
                {' '}{issue.retained} readable {issue.area} will remain. other browser data stays untouched.
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirming(false)}>cancel</Button>
                <Button variant="destructive" onClick={() => {
                  try {
                    resetDamagedRecords(issue)
                    setError('')
                    setConfirming(false)
                    onRefresh()
                  } catch {
                    setConfirming(false)
                    setError('reset failed. check storage and retry to review the latest data.')
                  }
                }}>confirm reset of {issue.area}</Button>
              </DialogFooter>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => {
                try { downloadRawBackup(issue) } catch { setError('backup failed. check downloads and retry.') }
              }}>download raw backup</Button>
              <Button variant="outline" onClick={() => setConfirming(true)}>reset damaged {issue.area}</Button>
            </div>
          )
        )}
        {!confirming && (
          <DialogFooter>
            <Button variant="outline" onClick={onCancel}>close</Button>
            <Button variant="outline" onClick={() => { setError(''); onRefresh() }}>retry</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
