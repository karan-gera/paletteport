import { useRef, useState, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Upload, ImageIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'


type ExtractViewProps = {
  onAddColors: (colors: string[]) => void
}

class InvalidImage extends Error {}

// Workers cannot reliably decode SVG blobs. Rasterize only this format at
// sampling resolution, then use the same worker for sampling and clustering.
async function svgPixels(url: string, signal: AbortSignal) {
  const image = new Image()
  image.src = url
  try { await image.decode() } catch { throw new InvalidImage() }
  signal.throwIfAborted()
  const scale = Math.min(1, 150 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return ctx.getImageData(0, 0, canvas.width, canvas.height).data
}

async function extractColorsFromImage(file: File, url: string, signal: AbortSignal): Promise<string[]> {
  const payload = file.type === 'image/svg+xml'
    ? await svgPixels(url, signal)
    : { bytes: await file.arrayBuffer(), type: file.type }
  signal.throwIfAborted()
  const worker = new Worker(new URL('./extraction.worker.ts', import.meta.url), { type: 'module' })
  let abort: () => void = () => {}
  try {
    return await new Promise<string[]>((resolve, reject) => {
      abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort)
      worker.onmessage = event => resolve(event.data)
      worker.onerror = worker.onmessageerror = () => reject(new Error('extraction failed'))
      worker.postMessage(payload, [payload instanceof Uint8ClampedArray ? payload.buffer : payload.bytes])
    })
  } finally {
    signal.removeEventListener('abort', abort)
    worker.terminate()
  }
}

export default function ExtractView({ onAddColors }: ExtractViewProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const extraction = useRef<AbortController | null>(null)
  const objectUrlRef = useRef<string | null>(null)
  const [extracted, setExtracted] = useState<string[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [isExtracting, setIsExtracting] = useState(false)
  const [extractError, setExtractError] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      extraction.current?.abort()
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    }
  }, [])

  const loadFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
    const url = URL.createObjectURL(file)
    objectUrlRef.current = url
    setImageSrc(url)
    setExtracted([])
    setSelected(new Set())
    setIsExtracting(true)
    setExtractError(null)
    extraction.current?.abort()
    const controller = new AbortController()
    extraction.current = controller
    extractColorsFromImage(file, url, controller.signal).then(colors => {
      if (controller.signal.aborted) return
      if (!colors.length) throw new InvalidImage()
      setExtracted(colors)
      setSelected(new Set(colors.map((_, i) => i)))
      setIsExtracting(false)
    }).catch(error => {
      if (controller.signal.aborted) return
      setExtractError(error instanceof InvalidImage
        ? 'could not load image — try a different file'
        : 'extraction unavailable — check your connection and try again')
      setIsExtracting(false)
    })
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) loadFile(file)
  }, [loadFile])

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) loadFile(file)
  }, [loadFile])

  // Drag-to-toggle: mousedown records whether this drag selects or deselects,
  // then mouseenter applies the same operation to every swatch crossed.
  const dragMode = useRef<'select' | 'deselect' | null>(null)

  const handleSwatchMouseDown = useCallback((i: number, e: React.MouseEvent) => {
    e.preventDefault()
    setSelected(prev => {
      const next = new Set(prev)
      dragMode.current = next.has(i) ? 'deselect' : 'select'
      if (next.has(i)) { next.delete(i) } else { next.add(i) }
      return next
    })
    const onMouseUp = () => {
      dragMode.current = null
      window.removeEventListener('mouseup', onMouseUp)
    }
    window.addEventListener('mouseup', onMouseUp)
  }, [])

  const handleSwatchMouseEnter = useCallback((i: number) => {
    if (dragMode.current === null) return
    setSelected(prev => {
      const next = new Set(prev)
      if (dragMode.current === 'select') { next.add(i) } else { next.delete(i) }
      return next
    })
  }, [])

  return (
    <div className="w-full max-w-4xl px-8 py-6 flex flex-col gap-6">
      {/* Drop zone — 16:9 proportioned, same as gradient preview */}
      <motion.div
        className="w-full relative"
        style={{ paddingBottom: '56.25%' }}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
      >
        <button
          type="button"
          aria-label={imageSrc ? 'choose another image' : 'browse for an image'}
          className={[
            'absolute inset-0 flex flex-col items-center justify-center rounded-xl border-2 border-dashed transition-colors duration-200 cursor-pointer gap-3 p-8 text-center select-none overflow-hidden',
            isDragging
              ? 'border-foreground/60 bg-foreground/5'
              : 'border-border hover:border-foreground/30 hover:bg-foreground/[0.02]',
          ].join(' ')}
          onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt="uploaded"
              className="max-h-full max-w-full rounded-lg object-contain pointer-events-none"
            />
          ) : (
            <>
              <span className="flex items-center gap-2 text-muted-foreground">
                <Upload className="size-5" />
                <ImageIcon className="size-5" />
              </span>
              <span className="font-mono text-sm text-muted-foreground lowercase">
                drop an image here, or click to browse
              </span>
              <span className="font-mono text-[11px] text-muted-foreground lowercase">
                png, jpg, gif, webp, svg — dominant colors extracted client-side
              </span>
            </>
          )}
        </button>
      </motion.div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleFileChange}
      />

      {/* Loading */}
      {isExtracting && (
        <motion.p
          className="font-mono text-xs text-muted-foreground lowercase motion-safe:animate-pulse"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <span role="status">extracting colors…</span>
          <Button variant="ghost" onClick={() => {
            extraction.current?.abort()
            setIsExtracting(false)
          }}>cancel</Button>
        </motion.p>
      )}

      {/* Error */}
      {extractError && (
        <motion.p role="alert"
          className="font-mono text-xs text-destructive lowercase"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {extractError}
        </motion.p>
      )}

      {/* Extracted swatches */}
      {extracted.length > 0 && (
        <motion.div
          className="flex flex-col gap-4"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
        >
          <p className="font-mono text-xs text-muted-foreground lowercase">
            extracted colors — click or drag to toggle
          </p>
          <div className="flex gap-3 flex-wrap select-none">
            {extracted.map((hex, i) => {
              const isSel = selected.has(i)
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={isSel}
                  onClick={event => {
                    // Pointer selection already happened on mousedown.
                    if (event.detail === 0) setSelected(previous => {
                      const next = new Set(previous)
                      if (next.has(i)) next.delete(i)
                      else next.add(i)
                      return next
                    })
                  }}
                  onMouseDown={e => handleSwatchMouseDown(i, e)}
                  onMouseEnter={() => handleSwatchMouseEnter(i)}
                  className="flex flex-col items-center gap-1.5 transition-all duration-150 reduced-motion-instant"
                  aria-label={hex}
                >
                  <div
                    className={[
                      'size-12 rounded-md border transition-all duration-150 reduced-motion-instant',
                      isSel
                        ? 'border-foreground/40 ring-2 ring-foreground ring-offset-2 ring-offset-background scale-105'
                        : 'border-border opacity-35',
                    ].join(' ')}
                    style={{ backgroundColor: hex }}
                  />
                  <span className="font-mono text-[10px] text-muted-foreground">{hex}</span>
                </button>
              )
            })}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="font-mono lowercase self-start"
            disabled={selected.size === 0}
            onClick={() => onAddColors(extracted.filter((_, i) => selected.has(i)))}
          >
            add {selected.size} color{selected.size !== 1 ? 's' : ''} to palette
          </Button>
        </motion.div>
      )}
    </div>
  )
}
