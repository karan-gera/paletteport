import { useRef, useState, type PointerEvent } from 'react'
import { dragRegion, wholeImage, type ImageRegion } from '@/helpers/imageRegion'
import { Button } from '@/components/ui/button'

type Props = {
  region: ImageRegion
  onExtract: (region: ImageRegion) => void
}

function point(event: PointerEvent<HTMLSpanElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  return {
    x: (event.clientX - bounds.left) * 100 / bounds.width,
    y: (event.clientY - bounds.top) * 100 / bounds.height,
  }
}

export function RegionPreview({ url, region, onExtract }: Props & { url: string }) {
  const [ratio, setRatio] = useState(1)
  const [draft, setDraft] = useState<ImageRegion | null>(null)
  const origin = useRef<{ id: number; x: number; y: number } | null>(null)
  const bounds = draft ?? region

  function update(event: PointerEvent<HTMLSpanElement>, commit: boolean) {
    const start = origin.current
    if (!start || start.id !== event.pointerId) return
    const end = point(event)
    const next = dragRegion(start.x, start.y, end.x, end.y)
    if (!commit) return setDraft(next)
    origin.current = null
    setDraft(null)
    if (next) onExtract(next)
  }

  return (
    <span className="grid size-full place-items-center [container-type:size] pointer-events-none">
      <span
        className="relative block overflow-hidden rounded-lg cursor-crosshair touch-none pointer-events-auto"
        style={{ width: `min(100cqw, ${100 * ratio}cqh)`, aspectRatio: ratio }}
        onClick={event => event.stopPropagation()}
        onPointerDown={event => {
          if (event.button !== 0 || origin.current) return
          event.currentTarget.setPointerCapture(event.pointerId)
          origin.current = { id: event.pointerId, ...point(event) }
        }}
        onPointerMove={event => update(event, false)}
        onPointerUp={event => update(event, true)}
        onLostPointerCapture={event => {
          if (origin.current?.id !== event.pointerId) return
          origin.current = null
          setDraft(null)
        }}
      >
        <img src={url} alt="uploaded" draggable={false} className="size-full pointer-events-none"
          onLoad={({ currentTarget }) => setRatio(currentTarget.naturalWidth / currentTarget.naturalHeight)}
        />
        {bounds !== wholeImage && (
          <span
            className="absolute border border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] pointer-events-none"
            style={{
              left: `${bounds.left}%`, top: `${bounds.top}%`,
              width: `${bounds.right - bounds.left}%`, height: `${bounds.bottom - bounds.top}%`,
            }}
          />
        )}
      </span>
    </span>
  )
}

export function RegionControls({ region, onExtract, onBrowse }: Props & { onBrowse: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  const [invalidRegion, setInvalidRegion] = useState<ImageRegion | null>(null)
  return (
    <div className="font-mono text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto">drag on the image to extract a region</span>
        <Button size="sm" variant="outline" onClick={() => {
          setInvalidRegion(null)
          form.current?.reset()
          onExtract(wholeImage)
        }}>whole image</Button>
        <Button size="sm" variant="outline" onClick={onBrowse}>choose another image</Button>
      </div>
      <details>
        <summary className="cursor-pointer">region bounds (%)</summary>
        <form
          ref={form}
          key={JSON.stringify(region)}
          className="flex flex-wrap items-end gap-2 pt-2"
          onChange={() => setInvalidRegion(null)}
          onSubmit={event => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const left = Number(data.get('left'))
            const top = Number(data.get('top'))
            const right = Number(data.get('right'))
            const bottom = Number(data.get('bottom'))
            if (left >= right || top >= bottom) return setInvalidRegion(region)
            setInvalidRegion(null)
            onExtract({ left, top, right, bottom })
          }}
        >
          {(['left', 'top', 'right', 'bottom'] as const).map(edge => (
            <label key={edge} className="grid gap-1">
              {edge}
              <input name={edge} type="number" min={0} max={100} step={0.1} required
                defaultValue={region[edge]} className="h-8 w-20 rounded border bg-background px-2" />
            </label>
          ))}
          <Button size="sm" type="submit">extract region</Button>
          {invalidRegion === region && <p role="alert">left must be less than right and top less than bottom</p>}
        </form>
      </details>
    </div>
  )
}
