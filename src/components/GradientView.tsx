import { useState, useCallback, useMemo, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Download, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import GradientStopBar from './GradientStopBar'
import StopColorPicker from './StopColorPicker'
import { generateGradientCSS, MAX_GRADIENT_STOPS } from '@/helpers/gradientGenerator'
import { parseGradientCSS } from '@/helpers/gradientImport'
import { type UseGradientStopsReturn } from '@/hooks/useGradientStops'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

type GradientViewProps = {
  palette: string[]         // current palette hex values (same order as colorIds)
  colorIds: string[]        // stable IDs for each palette color
  gradientState: UseGradientStopsReturn
  onOpenExport: () => void
  onRedrawGradient: () => void
  previewRatio: number
  onPreviewRatioChange: (ratio: number) => void
}

export default function GradientView({
  palette,
  colorIds,
  gradientState,
  onOpenExport,
  onRedrawGradient,
  previewRatio,
  onPreviewRatioChange,
}: GradientViewProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const {
    stops,
    angle,
    geometry,
    setGeometry,
    importGradient,
    addStop,
    removeStop,
    moveStop,
    setStopColor,
    setAngle,
  } = gradientState

  const [selectedStopId, setSelectedStopId] = useState<string | null>(null)

  const ASPECT_RATIOS = [
    { label: '16:9', ratio: 16 / 9 },
    { label: '4:3',  ratio: 4 / 3 },
    { label: '1:1',  ratio: 1 },
    { label: '4:5',  ratio: 4 / 5 },
    { label: '9:16', ratio: 9 / 16 },
  ] as const

  const paletteEntries = useMemo(
    () => palette.map((hex, i) => ({ colorId: colorIds[i], hex })),
    [palette, colorIds],
  )

  const gradientCSS = generateGradientCSS(gradientState.config)
  const [cssInput, setCssInput] = useState<string | null>(null)
  const [invalidCSS, setInvalidCSS] = useState(false)

  const selectedStop = stops.find(s => s.id === selectedStopId) ?? null

  // When adding from the bar, pick a sensible default color from the palette
  const handleAddStop = useCallback(
    (position: number) => {
      const entry = paletteEntries[0]
      if (!entry) return
      addStop(position, { type: 'palette', colorId: entry.colorId, hex: entry.hex })
    },
    [addStop, paletteEntries],
  )

  const handleSelectStop = useCallback((id: string) => {
    setSelectedStopId((prev: string | null) => (prev === id ? prev : id))
  }, [])

  const handleDragStart = useCallback(() => {
    setSelectedStopId(null)
  }, [])

  const handlePickPalette = useCallback(
    (colorId: string, hex: string) => {
      if (!selectedStopId) return
      setStopColor(selectedStopId, { type: 'palette', colorId, hex })
    },
    [selectedStopId, setStopColor],
  )

  const handlePickCustom = useCallback(
    (hex: string) => {
      if (!selectedStopId) return
      setStopColor(selectedStopId, { type: 'custom', hex })
    },
    [selectedStopId, setStopColor],
  )

  const [angleInputValue, setAngleInputValue] = useState(String(angle))
  const angleInputFocused = useRef(false)

  // Sync display value when angle changes from outside (e.g. +/− buttons)
  useEffect(() => {
    if (!angleInputFocused.current) setAngleInputValue(String(angle))
  }, [angle])

  const handleAngleInputChange = useCallback((raw: string) => {
    setAngleInputValue(raw)
    const n = parseFloat(raw)
    if (!isNaN(n)) setAngle(n)
  }, [setAngle])

  const handleAngleInputBlur = useCallback(() => {
    angleInputFocused.current = false
    const n = parseFloat(angleInputValue)
    if (isNaN(n) || angleInputValue.trim() === '') {
      setAngle(90)
      setAngleInputValue('90')
    } else {
      // Sync display to the normalized angle (e.g. 9999 → 360, -45 → 315)
      setAngleInputValue(String(angle))
    }
  }, [angleInputValue, angle, setAngle])

  return (
    <div className="flex flex-col gap-4 w-full px-8 py-6">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
        {(['linear', 'radial', 'conic'] as const).map(type => (
          <Button key={type} type="button" size="sm"
            aria-pressed={type === geometry.type}
            variant={type === geometry.type ? 'default' : 'outline'}
            onClick={() => setGeometry({ ...geometry, type })}>{type}</Button>
        ))}
        <Button type="button" size="sm" variant="outline" className="ml-auto"
          aria-expanded={cssInput !== null}
          onClick={() => { setCssInput(cssInput === null ? '' : null); setInvalidCSS(false) }}>
          import css
        </Button>
      </div>
      {cssInput !== null && (
        <form className="space-y-2 font-mono text-xs" onSubmit={event => {
          event.preventDefault()
          const parsed = parseGradientCSS(cssInput)
          if (!parsed) return setInvalidCSS(true)
          importGradient(parsed)
          setSelectedStopId(null)
          setCssInput(null)
        }}>
          <div className="flex gap-2">
            <input aria-label="css gradient" value={cssInput} maxLength={8193}
              className="flex-1 min-w-0 border border-border rounded px-2"
              placeholder="linear-gradient(90deg, #fff, #123456)"
              onChange={event => { setCssInput(event.target.value); setInvalidCSS(false) }} />
            <Button type="submit" size="sm">replace gradient</Button>
          </div>
          {invalidCSS && <p role="alert">use a single gradient with 2–51 hex colors, ascending percentages and angles in degrees.</p>}
        </form>
      )}
      {/* Aspect ratio toggle */}
      <div className="flex items-center gap-3 justify-end">
        {ASPECT_RATIOS.map(({ label, ratio }) => (
          <button
            type="button"
            key={label}
            onClick={() => onPreviewRatioChange(ratio)}
            className={[
              'font-mono text-[10px] transition-colors lowercase',
              previewRatio === ratio
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground/70',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Large gradient preview — height anchored to 16:9, width varies per ratio */}
      <div className="w-full relative" style={{ paddingBottom: '56.25%' }}>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            layout={!prefersReducedMotion}
            transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', damping: 28, stiffness: 260 }}
            className="cvd-color h-full rounded-xl border border-border"
            style={{ aspectRatio: String(previewRatio), background: gradientCSS }}
          />
        </div>
      </div>

      {/* Overlapping handles can represent distinct colors at a hard edge. */}
      <div className="flex items-center gap-3 font-mono text-xs">
        <select aria-label="edit gradient stop" className="bg-background"
          value={selectedStop?.id ?? ''}
          onChange={event => setSelectedStopId(event.target.value || null)}>
          <option value="">edit stop</option>
          {[...stops].sort((a, b) => a.position - b.position).map((stop, i) => (
            <option key={stop.id} value={stop.id}>
              {i + 1} · {stop.position}% · {stop.hex}
            </option>
          ))}
        </select>
        {stops.length >= MAX_GRADIENT_STOPS && <span role="status">stop limit reached</span>}
      </div>
      {/* Stop bar + picker */}
      <div className="relative">
        <GradientStopBar
          stops={stops}
          selectedStopId={selectedStopId}
          onAddStop={handleAddStop}
          onMoveStop={moveStop}
          onRemoveStop={removeStop}
          onSelectStop={handleSelectStop}
          onDragStart={handleDragStart}
        />

        {/* Color picker anchored to selected stop */}
        {selectedStop && (
          <div
            className="absolute top-0 w-full pointer-events-none"
            style={{ left: 0 }}
          >
            <div
              className="pointer-events-auto"
              style={{
                position: 'absolute',
                left: `${selectedStop.position}%`,
                top: 0,
              }}
            >
              <StopColorPicker
                stop={selectedStop}
                palette={paletteEntries}
                anchorPosition={selectedStop.position}
                onPickPalette={handlePickPalette}
                onPickCustom={handlePickCustom}
                onClose={() => setSelectedStopId(null)}
              />
            </div>
          </div>
        )}
      </div>

      {geometry.type !== 'linear' && (
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          {geometry.type === 'radial' && (
            <select aria-label="radial shape" className="bg-background" value={geometry.shape}
              onChange={event => setGeometry({ ...geometry, shape: event.target.value === 'ellipse' ? 'ellipse' : 'circle' })}>
              <option value="circle">circle</option>
              <option value="ellipse">ellipse</option>
            </select>
          )}
          {(['x', 'y'] as const).map(axis => (
            <label key={axis} className="flex items-center gap-2 flex-1">
              center {axis}
              <input type="range" min={0} max={100} value={geometry[axis]} aria-label={`center ${axis}`}
                className="min-w-0 w-20 flex-1 accent-foreground"
                onChange={event => setGeometry({ ...geometry, [axis]: Number(event.target.value) })} />
              {geometry[axis]}%
            </label>
          ))}
        </div>
      )}
      {geometry.type !== 'radial' && (
        <div className="flex items-center gap-4">
          <label
            htmlFor="gradient-angle"
            className="font-mono text-xs text-muted-foreground lowercase w-10 shrink-0"
          >
            angle
          </label>
          <input
            id="gradient-angle"
            type="range"
            aria-label="gradient angle"
            min={0}
            max={360}
            step="any"
            value={angle}
            onChange={e => setAngle(Math.round(Number(e.target.value)))}
            onKeyDown={event => {
              const delta = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key]
              if (!delta) return
              event.preventDefault()
              setAngle(Math.max(0, angle + delta))
            }}
            className="flex-1 accent-foreground"
          />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setAngle(angle - 1)}
              className="w-6 h-6 flex items-center justify-center rounded border border-border font-mono text-sm leading-none text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors"
              aria-label="decrease angle"
            >
              −
            </button>
            <div className="relative">
              <input
                type="number"
                aria-label="gradient angle in degrees"
                min={0}
                max={360}
                step="any"
                value={angleInputValue}
                onChange={e => handleAngleInputChange(e.target.value)}
                onFocus={() => { angleInputFocused.current = true }}
                onBlur={handleAngleInputBlur}
                className="w-20 font-mono text-xs pl-2 pr-5 py-1 rounded border border-border bg-background text-foreground text-right focus:outline-none focus:ring-1 focus:ring-foreground/30 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="absolute right-1.5 top-1/2 -translate-y-1/2 font-mono text-xs text-muted-foreground pointer-events-none select-none">°</span>
            </div>
            <button
              type="button"
              onClick={() => setAngle(angle + 1)}
              className="w-6 h-6 flex items-center justify-center rounded border border-border font-mono text-sm leading-none text-muted-foreground hover:text-foreground hover:bg-foreground/5 transition-colors"
              aria-label="increase angle"
            >
              +
            </button>
          </div>
        </div>
      )}
      {/* Actions row */}
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono lowercase text-xs gap-1.5"
          onClick={onRedrawGradient}
        >
          <RotateCcw size={12} />
          rebuild from palette
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="font-mono lowercase text-xs gap-1.5 ml-auto"
          onClick={onOpenExport}
        >
          <Download size={12} />
          export
        </Button>
      </div>
    </div>
  )
}
