import { useContrastScroll } from '@/hooks/useContrastScroll'
import { lazySurface } from '@/components/lazySurface'
import { Suspense, useState, useCallback, useEffect, forwardRef, useImperativeHandle } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
const ContrastResults = lazySurface(() => import('./ContrastResults'))

const TAB_VALUES = ['backgrounds', 'each-other'] as const

export type ContrastCheckerHandle = { cycleTab: () => void }

type ContrastCheckerProps = {
  colors: string[]
  expanded: boolean
  onToggle: () => void
}

const ContrastChecker = forwardRef<ContrastCheckerHandle, ContrastCheckerProps>(
function ContrastChecker({ colors, expanded, onToggle }, ref) {
  const resultsRef = useContrastScroll(expanded)
  const [activeTab, setActiveTab] = useState<string>(TAB_VALUES[0])

  const cycleTab = useCallback(() => {
    setActiveTab(prev => {
      const idx = TAB_VALUES.indexOf(prev as typeof TAB_VALUES[number])
      return TAB_VALUES[(idx + 1) % TAB_VALUES.length]
    })
  }, [])

  useImperativeHandle(ref, () => ({ cycleTab }), [cycleTab])

  useEffect(() => {
    if (colors.length < 2) setActiveTab(TAB_VALUES[0])
  }, [colors.length])

  if (colors.length === 0) return null

  return (
    <div className="w-full max-w-6xl flex flex-col items-center">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={expanded}
        onClick={onToggle}
        className="font-mono text-xs text-muted-foreground hover:text-foreground gap-1.5 h-7"
      >
        contrast
        {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
      </Button>

      <div
        className={`w-full overflow-hidden transition-all duration-300 ease-out reduced-motion-instant ${
          expanded ? 'max-h-[2000px] opacity-100 mt-3' : 'max-h-0 opacity-0'
        }`}
      >
        {expanded && (
          <Suspense fallback={<span role="status">loading contrast…</span>}>
            <div ref={resultsRef}>
              <ContrastResults colors={colors} activeTab={activeTab} setActiveTab={setActiveTab} />
            </div>
          </Suspense>
        )}
      </div>
    </div>
  )
})

export default ContrastChecker
