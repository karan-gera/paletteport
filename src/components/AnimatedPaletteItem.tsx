import { memo } from 'react'
import { motion } from 'framer-motion'
import PaletteItem from './PaletteItem'
import { BLUEPRINT_COLOR } from '@/helpers/colorTheory'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'

type AnimatedPaletteItemProps = {
  layoutId: string
  color: string
  index: number
  isLocked: boolean
  isEditing: boolean
  onEditStart: (index: number) => void
  onEditSave: (index: number, hex: string) => void
  onEditCancel: () => void
  onReroll: (index: number) => void
  onDelete: (index: number) => void
  onToggleLock: (index: number) => void
  onViewVariations: (index: number) => void
  swapMode: boolean
  isSwapSelected: boolean
  onSwapClick: (index: number) => void
}

function AnimatedPaletteItem({
  layoutId,
  color,
  index,
  isLocked,
  isEditing,
  onEditStart,
  onEditSave,
  onEditCancel,
  onReroll,
  onDelete,
  onToggleLock,
  onViewVariations,
  swapMode,
  isSwapSelected,
  onSwapClick,
}: AnimatedPaletteItemProps) {
  const prefersReducedMotion = usePrefersReducedMotion()
  return (
    <motion.div
      layoutId={prefersReducedMotion ? undefined : layoutId}
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: prefersReducedMotion ? 1 : isSwapSelected ? 1.05 : 1 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.95 }}
      transition={prefersReducedMotion ? { duration: 0 } : {
        layout: { type: 'spring', stiffness: 400, damping: 32 },
        opacity: { duration: 0.15, ease: 'easeOut' },
        scale: { duration: 0.15, ease: 'easeOut' },
      }}
      data-palette-color-id={layoutId}
      data-palette-index={index}
      className="relative flex flex-col items-center"
    >
      {swapMode && (
        <div
          className="absolute -top-2 -right-2 z-10 size-7 rounded-full flex items-center justify-center font-mono text-xs font-bold select-none"
          style={{
            backgroundColor: BLUEPRINT_COLOR,
            color: 'white',
          }}
        >
          {index + 1}
        </div>
      )}

      {isSwapSelected && (
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            boxShadow: `0 0 0 3px ${BLUEPRINT_COLOR}`,
            top: 0,
            width: 'var(--circle-size)',
            height: 'var(--circle-size)',
          }}
        />
      )}

      <PaletteItem
        color={color}
        isLocked={isLocked}
        isEditing={isEditing}
        onEditStart={() => onEditStart(index)}
        onEditSave={(hex) => onEditSave(index, hex)}
        onEditCancel={onEditCancel}
        onReroll={() => onReroll(index)}
        onDelete={() => onDelete(index)}
        onToggleLock={() => onToggleLock(index)}
        onViewVariations={() => onViewVariations(index)}
        swapMode={swapMode}
        isSwapSelected={isSwapSelected}
        onSwapClick={() => onSwapClick(index)}
      />
    </motion.div>
  )
}

export default memo(AnimatedPaletteItem)
