import { useState, useEffect, useCallback } from 'react'
import { Plus } from 'lucide-react'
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
import TagPillInput from './TagPillInput'
import type { PaletteCollection } from '@/helpers/storage'
import { getLibraryIssue, saveCollection } from '@/helpers/storage'

type SaveDialogProps = {
  defaultName?: string
  existingTags: string[]
  collections: PaletteCollection[]
  onCancel: () => void
  onSave: (name?: string, tags?: string[], collection?: string) => void
  onCollectionsUpdated: () => void
}

const HINTS = [
  { key: 'Enter', label: 'save' },
  { key: 'Esc', label: 'cancel' },
]

export default function SaveDialog({ defaultName, existingTags, collections, onCancel, onSave, onCollectionsUpdated }: SaveDialogProps) {
  const [issue, setIssue] = useState(getLibraryIssue)
  const [error, setError] = useState('')
  const [nameValue, setNameValue] = useState(defaultName ?? '')
  const [tags, setTags] = useState<string[]>([])
  const [collection, setCollection] = useState<string>('')
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')

  const handleSave = useCallback(() => {
    if (creatingCollection) return
    try {
      onSave(nameValue || undefined, tags.length > 0 ? tags : undefined, collection || undefined)
    } catch {
      setIssue(getLibraryIssue())
      setError('palette not saved. check browser storage and try again.')
    }
  }, [nameValue, tags, collection, creatingCollection, onSave])

  const createCollection = () => {
    const name = newCollectionName.trim()
    if (name) {
      try {
        if (saveCollection(name)) onCollectionsUpdated()
        setCollection(name)
        setError('')
      } catch {
        setIssue(getLibraryIssue())
        setError('collection not saved. check browser storage and try again.')
        return
      }
    }
    setCreatingCollection(false)
    setNewCollectionName('')
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only submit on Enter if focus is NOT inside the tag input
      const active = document.activeElement
      if (active instanceof HTMLButtonElement || active instanceof HTMLSelectElement) return
      const isTagInput = active?.closest('[data-tag-pill-input]')
      if (e.key === 'Enter' && !e.shiftKey && !isTagInput) {
        e.preventDefault()
        handleSave()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleSave])

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono lowercase">save palette</DialogTitle>
          <DialogDescription className="sr-only">
            name and organize this palette before saving it.
          </DialogDescription>
        </DialogHeader>
        {issue && issue.area !== 'blocked' && (
          <p role="alert" className="text-sm font-mono">
            unreadable {issue.area}. close this dialog and choose open to back up and recover your library.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <label htmlFor="save-palette-name" className="text-sm font-mono lowercase">name</label>
            <Input
              id="save-palette-name"
              value={nameValue}
              onChange={(e) => setNameValue(e.target.value)}
              placeholder="optional"
              className="font-mono"
              autoFocus
            />
          </div>
          <div className="grid gap-2">
            <span id="save-palette-tags-label" className="text-sm font-mono lowercase">tags</span>
            <div role="group" aria-labelledby="save-palette-tags-label" data-tag-pill-input>
              <TagPillInput
                tags={tags}
                onChange={setTags}
                suggestions={existingTags}
                placeholder="type and press enter"
              />
            </div>
            <p className="text-xs text-muted-foreground font-mono">press enter or comma to add a tag</p>
          </div>
          <div className="grid gap-2">
            <label htmlFor="save-palette-collection" className="text-sm font-mono lowercase">collection</label>
            <div className="flex gap-2">
              <select
                id="save-palette-collection"
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm font-mono shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">none</option>
                {collections.map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
              {!creatingCollection && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCreatingCollection(true)}
                  className="font-mono lowercase shrink-0 h-9"
                >
                  <Plus className="size-3.5" />
                  new
                </Button>
              )}
            </div>
            {creatingCollection && (
              <div className="flex gap-2">
                <Input
                  aria-label="new collection name"
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      e.stopPropagation()
                      createCollection()
                    }
                    if (e.key === 'Escape') {
                      e.stopPropagation()
                      setCreatingCollection(false)
                      setNewCollectionName('')
                    }
                  }}
                  onBlur={createCollection}
                  placeholder="collection name"
                  className="font-mono text-sm h-9"
                  autoFocus
                />
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel} className="font-mono lowercase">
            cancel
          </Button>
          <Button onClick={handleSave} className="font-mono lowercase">
            save
          </Button>
        </DialogFooter>
        <DialogKeyboardHints hints={HINTS} />
      </DialogContent>
    </Dialog>
  )
}
