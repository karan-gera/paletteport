import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

type PaletteHistoryProps = {
  history: string[][]
  currentIndex: number
  expanded: boolean
  onToggle: () => void
  onRestore: (index: number) => void
}

const SCROLL_AMOUNT = 228 // ~4 thumbnails wide

export default function PaletteHistory({ history, currentIndex, expanded, onToggle, onRestore }: PaletteHistoryProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const expandedRef = useRef(expanded)
  const prevLengthRef = useRef(history.length)

  useEffect(() => { expandedRef.current = expanded }, [expanded])

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.addEventListener('scroll', updateScrollState, { passive: true })
    return () => el.removeEventListener('scroll', updateScrollState)
  }, [updateScrollState])

  // The collapsed track has no thumbnails. Reading its width forces startup layout.
  useEffect(() => {
    if (!expanded) return
    const frame = requestAnimationFrame(updateScrollState)
    return () => cancelAnimationFrame(frame)
  }, [expanded, updateScrollState])

  // Scroll to end when a new entry is pushed
  useEffect(() => {
    if (expandedRef.current && history.length > prevLengthRef.current) {
      requestAnimationFrame(() => {
        const el = scrollRef.current
        if (!el) return
        el.scrollTo({ left: el.scrollWidth, behavior: expandedRef.current && !prefersReducedMotion ? 'smooth' : 'instant' })
      })
    }
    prevLengthRef.current = history.length
  }, [history.length, prefersReducedMotion])

  // Scroll to current thumbnail when jumping (user clicks a thumbnail / undo / redo)
  // Uses container-relative scroll to avoid propagating to page scroll ancestors.
  useEffect(() => {
    if (!expanded || !scrollRef.current) return
    const el = scrollRef.current
    const child = el.children[currentIndex] as HTMLElement | undefined
    if (!child) return
    const childRect = child.getBoundingClientRect()
    const containerRect = el.getBoundingClientRect()
    if (childRect.left < containerRect.left) {
      el.scrollBy({ left: childRect.left - containerRect.left, behavior: prefersReducedMotion ? 'instant' : 'smooth' })
    } else if (childRect.right > containerRect.right) {
      el.scrollBy({ left: childRect.right - containerRect.right, behavior: prefersReducedMotion ? 'instant' : 'smooth' })
    }
  }, [currentIndex, expanded, prefersReducedMotion])

  const scrollLeft = useCallback(() => {
    scrollRef.current?.scrollBy({ left: -SCROLL_AMOUNT, behavior: prefersReducedMotion ? 'instant' : 'smooth' })
  }, [prefersReducedMotion])

  const scrollRight = useCallback(() => {
    scrollRef.current?.scrollBy({ left: SCROLL_AMOUNT, behavior: prefersReducedMotion ? 'instant' : 'smooth' })
  }, [prefersReducedMotion])

  return (
    <div className="w-full flex flex-col items-center">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={expanded}
        onClick={onToggle}
        className="font-mono text-xs text-muted-foreground hover:text-foreground gap-1.5 h-7 lowercase"
      >
        history
        {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
      </Button>

      <div
        className={`w-full overflow-hidden transition-all duration-300 ease-out reduced-motion-instant ${
          expanded ? 'max-h-40 opacity-100 mt-3' : 'max-h-0 opacity-0'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground lowercase shrink-0">
            {history.length > 0 ? `${currentIndex + 1}/${history.length}` : '—'}
          </span>

          <div className="relative flex-1 min-w-0">
            {/* Scroll track */}
            <div
              ref={scrollRef}
              className="flex gap-1.5 overflow-x-auto scrollbar-none py-1 px-5"
            >
              <AnimatePresence initial={false}>
                {expanded && history.map((snapshot, i) => (
                  <motion.button
                    key={i}
                    type="button"
                    onClick={() => onRestore(i)}
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.75 }}
                    animate={{
                      opacity: i === currentIndex ? 1 : i < currentIndex ? 0.6 : 0.3,
                      scale: 1,
                    }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.75 }}
                    whileHover={i !== currentIndex ? { opacity: i < currentIndex ? 1 : 0.6 } : undefined}
                    transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.15, ease: 'easeOut' }}
                    className={`shrink-0 h-8 w-14 rounded-md border overflow-hidden cursor-pointer ${
                      i === currentIndex ? 'ring-2 ring-ring' : ''
                    }`}
                    aria-label={`restore palette snapshot ${i + 1}`}
                    aria-current={i === currentIndex ? 'true' : undefined}
                  >
                    <div className="flex h-full">
                      {snapshot.map((color, j) => (
                        <div key={j} className="flex-1 h-full" style={{ backgroundColor: color }} />
                      ))}
                    </div>
                  </motion.button>
                ))}
              </AnimatePresence>
            </div>

            {/* Left fade + scroll button */}
            <div className="absolute left-0 top-0 bottom-0 z-10 w-10 flex items-center pointer-events-none">
              <div
                className={`absolute inset-0 bg-gradient-to-r from-background to-transparent transition-opacity duration-200 ${
                  canScrollLeft ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <button
                type="button"
                onClick={scrollLeft}
                tabIndex={canScrollLeft ? 0 : -1}
                aria-label="scroll history left"
                className={`relative pointer-events-auto text-muted-foreground hover:text-foreground transition-all duration-200 reduced-motion-instant ${
                  canScrollLeft ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <ChevronLeft className="size-3.5" />
              </button>
            </div>

            {/* Right fade + scroll button */}
            <div className="absolute right-0 top-0 bottom-0 z-10 w-10 flex items-center justify-end pointer-events-none">
              <div
                className={`absolute inset-0 bg-gradient-to-l from-background to-transparent transition-opacity duration-200 ${
                  canScrollRight ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <button
                type="button"
                onClick={scrollRight}
                tabIndex={canScrollRight ? 0 : -1}
                aria-label="scroll history right"
                className={`relative pointer-events-auto text-muted-foreground hover:text-foreground transition-all duration-200 reduced-motion-instant ${
                  canScrollRight ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
