import { reportStorageFailure } from '@/helpers/preferences'
import { useState, useCallback, useEffect, useRef } from 'react'
import {
  initStopsFromPalette,
  MAX_GRADIENT_STOPS,
  type GradientStop,
  type GradientConfig,
  type GradientGeometry,
} from '@/helpers/gradientGenerator'

const MIN_STOPS = 2
const COLLISION_GUARD = 2 // minimum % distance between stops
const DEFAULT_ANGLE = 90
const STORAGE_KEY = 'color-palette:gradient'
const SAVE_DEBOUNCE_MS = 800

type ColorSource =
  | { type: 'palette'; colorId: string; hex: string }
  | { type: 'custom'; hex: string }

export type UseGradientStopsReturn = {
  geometry: GradientGeometry
  config: GradientConfig
  setGeometry: (geometry: GradientGeometry) => void
  importGradient: (config: GradientConfig) => void
  stops: GradientStop[]
  angle: number
  addStop: (position: number, source: ColorSource) => void
  removeStop: (id: string) => void
  moveStop: (id: string, newPosition: number) => void
  setStopColor: (id: string, source: ColorSource) => void
  setAngle: (degrees: number) => void
  syncPaletteColors: (palette: Array<{ id: string; hex: string }>) => void
  resetToPalette: (colors: string[], colorIds: string[]) => void
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function isTooClose(
  position: number,
  stops: GradientStop[],
  excludeId?: string,
): boolean {
  return stops.some(
    s => s.id !== excludeId && Math.abs(s.position - position) < COLLISION_GUARD,
  )
}

function sourceToStop(
  source: ColorSource,
): Pick<GradientStop, 'hex' | 'source'> {
  if (source.type === 'palette') {
    return {
      hex: source.hex,
      source: { type: 'palette', colorId: source.colorId },
    }
  }
  return {
    hex: source.hex,
    source: { type: 'custom' },
  }
}

type PersistedGradient = Partial<GradientGeometry> & {
  stops: GradientStop[]
  angle: number
}

function loadPersisted(): PersistedGradient | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedGradient
    if (!Array.isArray(parsed.stops) || parsed.stops.length < MIN_STOPS || parsed.stops.length > MAX_GRADIENT_STOPS) return null
    if (!Number.isFinite(parsed.angle)) return null
    if (!parsed.stops.every(s => typeof s?.id === 'string' && typeof s.hex === 'string'
      && /^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(s.hex)
      && Number.isFinite(s.position) && s.position >= 0 && s.position <= 100
      && (s.source?.type === 'custom' || (s.source?.type === 'palette' && typeof s.source.colorId === 'string')))) return null
    return parsed
  } catch (e) {
    console.warn('[useGradientStops] Failed to load persisted state:', e)
    return null
  }
}

export function useGradientStops(
  initialColors: string[] = [],
  initialColorIds: string[] = [],
): UseGradientStopsReturn {
  const persisted = useRef(loadPersisted()).current

  const [stops, setStops] = useState<GradientStop[]>(() =>
    persisted?.stops ?? initStopsFromPalette(initialColors, initialColorIds),
  )
  const [angle, setAngleState] = useState<number>(
    () => persisted?.angle ?? DEFAULT_ANGLE,
  )

  const [geometry, setGeometry] = useState<GradientGeometry>(() => ({
    type: persisted?.type === 'radial' || persisted?.type === 'conic' ? persisted.type : 'linear',
    shape: persisted?.shape === 'ellipse' ? 'ellipse' : 'circle',
    x: typeof persisted?.x === 'number' ? clamp(persisted.x, 0, 100) : 50,
    y: typeof persisted?.y === 'number' ? clamp(persisted.y, 0, 100) : 50,
  }))
  const importGradient = useCallback(({ stops, angle, ...geometry }: GradientConfig) => {
    if (stops.length < MIN_STOPS || stops.length > MAX_GRADIENT_STOPS) return
    setGeometry(geometry)
    setAngleState(angle)
    setStops(stops)
  }, [])

  // Keep a ref with the latest values so beforeunload can flush synchronously
  const latestRef = useRef({ stops, angle, ...geometry })
  useEffect(() => {
    latestRef.current = { stops, angle, ...geometry }
  }, [stops, angle, geometry])

  // Debounced save to localStorage whenever stops or angle change
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ stops, angle, ...geometry }))
      } catch (e) {
        reportStorageFailure()
        console.warn('[useGradientStops] Failed to save state:', e)
      }
    }, SAVE_DEBOUNCE_MS)
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [stops, angle, geometry])

  // Flush latest values synchronously on page unload so a refresh mid-debounce
  // doesn't revert to the previously-saved state
  useEffect(() => {
    function saveNow() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestRef.current))
      } catch (e) {
        reportStorageFailure()
        console.warn('[useGradientStops] Failed to flush state on unload:', e)
      }
    }
    window.addEventListener('beforeunload', saveNow)
    return () => window.removeEventListener('beforeunload', saveNow)
  }, [])

  const addStop = useCallback((position: number, source: ColorSource) => {
    const clamped = clamp(Math.round(position), 0, 100)
    setStops(prev => {
      if (prev.length >= MAX_GRADIENT_STOPS || isTooClose(clamped, prev)) return prev
      const newStop: GradientStop = {
        id: crypto.randomUUID(),
        position: clamped,
        ...sourceToStop(source),
      }
      return [...prev, newStop]
    })
  }, [])

  const removeStop = useCallback((id: string) => {
    setStops(prev => {
      if (prev.length <= MIN_STOPS) return prev
      return prev.filter(s => s.id !== id)
    })
  }, [])

  const moveStop = useCallback((id: string, newPosition: number) => {
    const clamped = clamp(Math.round(newPosition), 0, 100)
    setStops(prev => {
      if (isTooClose(clamped, prev, id)) return prev
      return prev.map(s => (s.id === id ? { ...s, position: clamped } : s))
    })
  }, [])

  const setStopColor = useCallback((id: string, source: ColorSource) => {
    setStops(prev =>
      prev.map(s => (s.id === id ? { ...s, ...sourceToStop(source) } : s)),
    )
  }, [])

  const setAngle = useCallback((degrees: number) => {
    if (!Number.isFinite(degrees)) return
    // Negative values wrap around (e.g. -45 → 315); positive values clamp to [0, 360]
    const normalized = degrees < 0 ? ((degrees % 360) + 360) % 360 : clamp(degrees, 0, 360)
    setAngleState(normalized)
  }, [])

  // Called when the palette changes — updates hex on palette-linked stops.
  // If a stop's colorId no longer exists in the palette (color was deleted),
  // the stop is converted to a custom stop, freezing its current hex in place.
  const syncPaletteColors = useCallback(
    (palette: Array<{ id: string; hex: string }>) => {
      const lookup = new Map(palette.map(p => [p.id, p.hex]))
      setStops(prev =>
        prev.map(s => {
          if (s.source.type !== 'palette') return s
          const newHex = lookup.get(s.source.colorId)
          if (newHex === undefined) return { ...s, source: { type: 'custom' } }
          if (newHex === s.hex) return s
          return { ...s, hex: newHex }
        }),
      )
    },
    [],
  )

  // Completely re-seeds stops from the current palette
  const resetToPalette = useCallback((colors: string[], colorIds: string[]) => {
    setStops(initStopsFromPalette(colors, colorIds))
  }, [])

  return {
    geometry,
    config: { stops, angle, ...geometry },
    setGeometry,
    importGradient,
    stops,
    angle,
    addStop,
    removeStop,
    moveStop,
    setStopColor,
    setAngle,
    syncPaletteColors,
    resetToPalette,
  }
}
