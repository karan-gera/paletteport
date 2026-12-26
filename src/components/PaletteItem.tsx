import { lazySurface } from '@/components/lazySurface'
import { useCallback, useSyncExternalStore, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { Blend, Check, Pencil, Pipette, RefreshCw, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import LockIcon from './LockIcon'
import ColorFormatMenu from './ColorFormatMenu'
import { hasEyeDropper, pickColorNative } from '@/helpers/eyeDropper'
import { BLUEPRINT_COLOR, hexLuminance, hexToHsl } from '@/helpers/colorTheory'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

const PickerPopover = lazySurface(() => import('./PickerPopover'))
let nameDatabase: typeof import('@/helpers/colorNaming') | undefined
const listeners = new Set<() => void>()
function subscribeNames(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// Listen before the first swatch mounts so the first add command loads names too.
const interaction = new AbortController()
let loadingNames = false
function loadNames(event: Event) {
  if (loadingNames || nameDatabase || (event instanceof KeyboardEvent && event.repeat)) return
  loadingNames = true
  // After a failure, retry only on deliberate input or reconnection.
  window.removeEventListener('pointermove', loadNames)
  import('@/helpers/colorNaming').then(module => {
    interaction.abort()
    nameDatabase = module
    listeners.forEach(listener => listener())
  }).catch(() => {
    loadingNames = false
  })
}
for (const event of ['pointermove', 'pointerdown', 'keydown', 'online']) {
  window.addEventListener(event, loadNames, { signal: interaction.signal })
}

// A shared link can render immediately without downloading the name database.
function basicName(color: string) {
  const { h, s, l } = hexToHsl(color)
  if (l < 4) return 'black'
  if (l > 96) return 'white'
  if (s < 8) return 'gray'
  return ['red', 'orange', 'yellow', 'lime', 'green', 'mint', 'cyan', 'azure', 'blue', 'purple', 'magenta', 'pink'][Math.round(h / 30) % 12]
}

type PaletteItemProps = {
  color: string
  isLocked: boolean
  isEditing: boolean
  onEditStart: () => void
  onEditSave: (newHex: string) => void
  onEditCancel: () => void
  onReroll: () => void
  onDelete: () => void
  onToggleLock: () => void
  onViewVariations: () => void
  swapMode?: boolean
  isSwapSelected?: boolean
  onSwapClick?: () => void
}

export default function PaletteItem({ color, isLocked, isEditing, onEditStart, onEditSave, onEditCancel, onReroll, onDelete, onToggleLock, onViewVariations, swapMode, isSwapSelected, onSwapClick }: PaletteItemProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const [isHovered, setIsHovered] = useState(false)
  const [editValue, setDraft] = useState('')
  const [editInvalid, setEditInvalid] = useState(false)
  const setEditValue = useCallback((value: string) => {
    setDraft(value)
    setEditInvalid(false)
  }, [])
  const [showColorPicker, setShowColorPicker] = useState(false)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const names = useSyncExternalStore(subscribeNames, () => nameDatabase)
  const match = names?.getColorName(color)
  const label = match?.name ?? basicName(color)

  const fillChar = useMemo(() => hexLuminance(color) > 128 ? 'f' : '0', [color])
  const previewColor = isEditing ? '#' + editValue.padEnd(6, fillChar) : color

  useEffect(() => {
    setShowColorPicker(false)
    if (isEditing) {
      setEditValue(color.replace('#', ''))
      requestAnimationFrame(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      })
    }
  }, [isEditing, color, setEditValue])

  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6)
    setEditValue(v)
  }

  const handleConfirm = () => {
    if (editValue.length === 6) {
      editButtonRef.current?.focus()
      onEditSave('#' + editValue.toLowerCase())
    } else {
      setEditInvalid(true)
      inputRef.current?.focus()
    }
  }

  const cancelEdit = () => {
    editButtonRef.current?.focus()
    onEditCancel()
  }

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleConfirm()
    }
  }

  const textColor = useMemo(() => hexLuminance(previewColor) > 160 ? '#111111' : '#ffffff', [previewColor])

  const showLockIcon = !swapMode && (isLocked || isHovered)
  const showSwapHoverRing = swapMode && isHovered && !isSwapSelected

  const handleCircleClick = () => {
    if (swapMode && onSwapClick) {
      onSwapClick()
    } else {
      onToggleLock()
    }
  }

  return (
      <LayoutGroup>
        <div className="flex flex-col items-center gap-2 w-[var(--circle-size)]">
          <button
            type="button"
            className={`cvd-color size-[var(--circle-size)] rounded-full border-2 flex items-center justify-center relative cursor-pointer ${isEditing ? 'editing' : ''}`}
            style={{
              backgroundColor: previewColor,
              borderColor: textColor,
              borderStyle: 'dashed',
              color: textColor,
              boxShadow: showSwapHoverRing ? `0 0 0 3px ${BLUEPRINT_COLOR}40` : undefined,
            }}
            aria-label={swapMode ? `select color ${color} to rearrange` : `${isLocked ? 'unlock' : 'lock'} color ${color}`}
            aria-pressed={swapMode ? isSwapSelected : undefined}
            data-palette-control="circle"
            onClick={handleCircleClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {showLockIcon && (
              <div
                className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 reduced-motion-instant"
                style={{ opacity: isLocked ? 1 : 0.7 }}
              >
                <LockIcon isLocked={isLocked} size={32} color={textColor} />
              </div>
            )}
          </button>

          <AnimatePresence initial={false} mode="popLayout">
            {!swapMode && (
              <motion.div
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.95 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.15, ease: 'easeOut' }}
                className="grid grid-cols-2 items-center gap-1.5 min-[944px]:flex"
              >
              <Button ref={editButtonRef} data-tip="edit" variant="ghost" size="icon-sm" onClick={onEditStart} aria-label={`edit color ${color}`} data-palette-control="edit">
                <Pencil className="size-4" />
              </Button>

              <Button data-tip="reroll"
                variant="ghost"
                size="icon-sm"
                onClick={onReroll}
                disabled={isLocked}
                aria-label={`reroll color ${color}`}
                data-palette-control="reroll"
                className={isLocked ? 'opacity-40' : ''}
              >
                <RefreshCw className="size-4" />
              </Button>

              <Button data-tip="delete" variant="ghost" size="icon-sm" onClick={onDelete} aria-label={`delete color ${color}`} data-palette-control="delete" className="text-destructive hover:text-destructive">
                <Trash2 className="size-4" />
              </Button>

              <Button data-tip="variations" variant="ghost" size="icon-sm" onClick={onViewVariations} aria-label={`view variations for ${color}`} data-palette-control="variations">
                <Blend className="size-4" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.span
          layout={!prefersReducedMotion}
          transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
          className="font-mono text-xs text-muted-foreground lowercase truncate max-w-[var(--circle-size)] text-center"
          title={label}
        >
          {label}
        </motion.span>

        <motion.div
          layout={!prefersReducedMotion}
          transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
          className="relative flex items-center justify-center"
          onBlur={event => {
            if (!isEditing) return
            const editor = event.currentTarget
            requestAnimationFrame(() => {
              if (!editor.contains(inputRef.current)) return
              const active = document.activeElement
              if (!editor.contains(active) && !active?.closest('[data-color-picker]')) onEditCancel()
            })
          }}
          onKeyDown={event => {
            if (isEditing && event.key === 'Escape' && !showColorPicker && !event.defaultPrevented) {
              event.preventDefault()
              event.stopPropagation()
              cancelEdit()
            }
          }}
        >
          {isEditing && (
            <div
              className="absolute right-full mr-1.5 flex items-center gap-1"
              onMouseDown={(event) => {
                if ((event.target as Element).closest('[data-surface-retry]')) event.preventDefault()
              }}
              onClickCapture={(event) => {
                // Return keyboard focus before the retry button unmounts.
                if ((event.target as Element).closest('[data-surface-retry]')) inputRef.current?.focus()
              }}
            >
              {hasEyeDropper && (
                <button
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); e.stopPropagation() }}
                  onClick={async () => {
                    const hex = await pickColorNative()
                    if (hex) setEditValue(hex.replace('#', ''))
                  }}
                  aria-label="pick color from screen"
                  className="text-muted-foreground cursor-pointer hover:text-foreground transition-colors"
                >
                  <Pipette className="size-3" />
                </button>
              )}
              <Suspense fallback={null}>
                <PickerPopover {...{ showColorPicker, setShowColorPicker, editValue, fillChar, setEditValue }} />
              </Suspense>
            </div>
          )}

          <div className={`flex items-center border-b transition-colors duration-200 ${
            isEditing
              ? (editInvalid ? 'border-red-500' : 'border-foreground')
              : 'border-transparent'
          }`}>
            {isEditing ? (
              <>
                <span role="alert" className="sr-only">{editInvalid ? 'enter six hex digits' : ''}</span>
                <span className="font-mono text-xs text-muted-foreground">#</span>
                <input
                  ref={inputRef}
                  type="text"
                  value={editValue}
                  onChange={handleEditChange}
                  onKeyDown={handleEditKeyDown}
                  aria-invalid={editInvalid}
                  aria-label={`hex value for ${color}`}
                  className="font-mono text-xs text-muted-foreground uppercase bg-transparent outline-none w-[6ch] p-0 border-0"
                  maxLength={6}
                />
              </>
            ) : (
              <ColorFormatMenu color={color} cssName={match?.cssName} />
            )}
          </div>

          {isEditing && (
            <div className="absolute left-full ml-1.5 flex items-center gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={cancelEdit}
                aria-label="cancel color edit"
                className="text-muted-foreground hover:text-destructive transition-colors p-0.5 cursor-pointer"
              >
                <X className="size-3" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleConfirm}
                aria-label="save color edit"
                className="text-muted-foreground hover:text-foreground transition-colors p-0.5 cursor-pointer"
              >
                <Check className="size-3" />
              </button>
            </div>
          )}
        </motion.div>
        </div>
      </LayoutGroup>
  )
}
