import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from './usePrefersReducedMotion'

/** Wait for the lazy results and the opening transition. Restored panels stay put. */
export function useContrastScroll(expanded: boolean) {
  const reduced = usePrefersReducedMotion()
  const [results, setResults] = useState<HTMLDivElement | null>(null)
  const pending = useRef(!expanded)

  useEffect(() => {
    if (!expanded) {
      pending.current = true
      return
    }
    if (!results || !pending.current) return
    const timer = window.setTimeout(() => {
      pending.current = false
      window.scrollTo({ top: document.body.scrollHeight, behavior: reduced ? 'instant' : 'smooth' })
    }, reduced ? 0 : 350)
    return () => window.clearTimeout(timer)
  }, [expanded, results, reduced])

  return setResults
}
