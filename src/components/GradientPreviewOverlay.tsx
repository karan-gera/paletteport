import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useModalOverlayFocus } from '@/hooks/useModalOverlayFocus'

import { generateGradientCSS, type GradientConfig } from '@/helpers/gradientGenerator'

type GradientPreviewOverlayProps = {
  config: GradientConfig
  aspectRatio: number
  onClose: () => void
}

export default function GradientPreviewOverlay({ onClose, config, aspectRatio }: GradientPreviewOverlayProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  const overlayRef = useModalOverlayFocus({ onClose })
  return (
    <motion.div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="gradient preview"
      tabIndex={-1}
      className="fixed inset-0 z-[9997] bg-background flex flex-col"
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
      onClick={onClose}
    >
      <div className="flex-1 flex items-center justify-center">
        <div className="cvd-color" style={{
          width: `min(100%, calc((100dvh - 3.5rem) * ${aspectRatio}))`,
          aspectRatio,
          background: generateGradientCSS(config),
        }} />
      </div>

      {/* Bottom bar */}
      <div
        className="shrink-0 h-14 flex items-center justify-end px-6 border-t border-border/50 bg-background/80 backdrop-blur-sm"
        onClick={e => e.stopPropagation()}
      >
        <button
          data-overlay-initial-focus
          type="button"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-md hover:bg-foreground/5"
          aria-label="close preview"
        >
          <X className="size-4" />
        </button>
      </div>
    </motion.div>
  )
}
