import { lazySurface } from '@/components/lazySurface'
import { hasStorageFailure, subscribeStorageFailure } from '@/helpers/preferences'
import { useSyncExternalStore, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LayoutGroup, motion, AnimatePresence } from 'framer-motion'
import Header from '@/components/Header'
import { type CVDToggleHandle } from '@/components/CVDToggle'
import Controls from '@/components/Controls'
import AnimatedPaletteContainer from '@/components/AnimatedPaletteContainer'
import GlobalColorRelationshipSelector from '@/components/GlobalColorRelationshipSelector'
import ContrastChecker, { type ContrastCheckerHandle } from '@/components/ContrastChecker'
import PaletteHistory from '@/components/PaletteHistory'
import ConfirmDialog from '@/components/ConfirmDialog'
import ViewTabStrip from '@/components/ViewTabStrip'
import KeyboardHints from '@/components/KeyboardHints'
import FirstVisitWelcome from '@/components/FirstVisitWelcome'
import CVDFilters from '@/components/CVDFilters'
import NotificationToast from '@/components/NotificationToast'
import { useTheme } from '@/hooks/useTheme'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
import { useGradientStops } from '@/hooks/useGradientStops'
import { useUIPanels } from '@/hooks/useUIPanels'
import { usePaletteColors } from '@/hooks/usePaletteColors'
import { useColorEditing } from '@/hooks/useColorEditing'
import { useSwapMode } from '@/hooks/useSwapMode'
import { usePresetControl } from '@/hooks/usePresetControl'
import { useViewNavigation } from '@/hooks/useViewNavigation'
import { useDialogState } from '@/hooks/useDialogState'
import { useFirstVisitWelcome } from '@/hooks/useFirstVisitWelcome'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { useFocusReturn } from '@/hooks/useFocusReturn'
import { savePalette, removePalette, getSavedPalettes, getCollections, getAllTags } from '@/helpers/storage'
import type { PaletteCollection } from '@/helpers/storage'
import { MAX_COLORS } from '@/helpers/colorTheory'
import { copyShareUrl } from '@/helpers/urlShare'
import { hasEyeDropper, pickColorNative } from '@/helpers/eyeDropper'

import HarmonyScore from '@/components/HarmonyScore'
const GradientView = lazySurface(() => import('@/components/GradientView'))
const GradientExportDialog = lazySurface(() => import('@/components/GradientExportDialog'))
const GradientPreviewOverlay = lazySurface(() => import('@/components/GradientPreviewOverlay'))
const ExtractView = lazySurface(() => import('@/components/ExtractView'))
const ExportDialog = lazySurface(() => import('@/components/ExportDialog'))
const OpenDialog = lazySurface(() => import('@/components/OpenDialog'))
const SaveDialog = lazySurface(() => import('@/components/SaveDialog'))
const ColorVariations = lazySurface(() => import('@/components/ColorVariations'))
const DocsOverlay = lazySurface(() => import('@/components/DocsOverlay'))
const PalettePreviewOverlay = lazySurface(() => import('@/components/PalettePreviewOverlay'))

type OverlayLoadingFallbackProps = {
  label: string
}

function OverlayLoadingFallback({ label }: OverlayLoadingFallbackProps) {
  const fallbackRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const activeElement = document.activeElement
    const previousFocus = activeElement instanceof HTMLElement ? activeElement : null
    fallbackRef.current?.focus()

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        event.preventDefault()
        fallbackRef.current?.focus()
      }
    }

    document.addEventListener('keydown', trapFocus)
    return () => {
      document.removeEventListener('keydown', trapFocus)
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  return (
    <div
      ref={fallbackRef}
      className="fixed inset-0 z-[9997] bg-background flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      aria-busy="true"
      tabIndex={-1}
    >
      <p className="font-mono text-sm text-muted-foreground lowercase" role="status" aria-live="polite">
        {label}
      </p>
    </div>
  )
}

function App() {
  const storageFailed = useSyncExternalStore(subscribeStorageFailure, hasStorageFailure)
  const [docsEntry, setDocsEntry] = useState<{ tab: 'help'; page: string } | null>(null)
  const prefersReducedMotion = usePrefersReducedMotion()
  const {
    isOpenDialog, setIsOpenDialog,
    savedPalettes, setSavedPalettes,
    isSaveDialog, setIsSaveDialog,
    isExportDialog, setIsExportDialog,
    exportInitialView, setExportInitialView,
    isGradientExportDialog, setIsGradientExportDialog,
    pendingPreset, setPendingPreset,
    pendingExtractColors, setPendingExtractColors,
    handleOpen, handleSave, handleImageExport,
    isAnyOpen: isAnyDialogStateOpen,
    closeAll: closeDialogs,
  } = useDialogState()
  const [savedCollections, setSavedCollections] = useState<PaletteCollection[]>(() => getCollections())
  const {
    showHints, showContrast, showDocs, showHistory, showHarmony,
    notification, setNotification, setShowHistory, setShowHarmony,
    toggleHints, toggleContrast, toggleDocs, closeDocs,
  } = useUIPanels()
  const { isWelcomeOpen, dismissWelcome } = useFirstVisitWelcome()
  const contrastRef = useRef<HTMLDivElement>(null)
  const cycleContrastTabRef = useRef<ContrastCheckerHandle>(null)
  const cycleCVDRef = useRef<CVDToggleHandle>(null)
  const colorInputRef = useRef<HTMLInputElement>(null)
  const {
    captureFocus: captureOpenDialogFocus,
    restoreFocus: restoreOpenDialogFocus,
  } = useFocusReturn()
  const {
    captureFocus: captureSaveDialogFocus,
    restoreFocus: restoreSaveDialogFocus,
  } = useFocusReturn()
  const {
    history,
    historyIndex,
    current,
    canUndo,
    canRedo,
    navigationEpoch,
    undo,
    redo,
    jumpTo,
    commitColorValues,
    pushFresh,
    applyPresetColors,
    replacePalette,
    lockedStates,
    colorIds,
    globalRelationship,
    addColor,
    rerollAt,
    rerollAll,
    deleteAt,
    toggleLockAt,
    swapColors,
    handleRelationshipChange,
    cycleRelationship,
    addPickedColor,
  } = usePaletteColors()
  const { cycleTheme } = useTheme({ syncExternalChanges: false })

  const {
    editIndex,
    variationsIndex,
    setEditIndex,
    setVariationsIndex,
    openEdit,
    openVariations,
    handleEditSave,
    replaceColorFromVariation,
    isAnyOpen: isColorEditingOpen,
    closeAll: closeColorEditing,
  } = useColorEditing({ current, push: commitColorValues })
  const {
    swapMode,
    swapSelection,
    toggleSwapMode,
    handleSwapClick,
    close: closeSwapMode,
  } = useSwapMode({ swapColors, setEditIndex })
  const gradientState = useGradientStops(current ?? [], colorIds)
  const { syncPaletteColors } = gradientState
  const {
    activeView,
    showPreviewOverlay,
    setShowPreviewOverlay,
    showGradientPreviewOverlay,
    setShowGradientPreviewOverlay,
    gradientPreviewRatio,
    setGradientPreviewRatio,
    handleSwitchView,
    handleToggleView,
    handleTogglePreview,
    handleToggleExtract,
    handleRedrawGradient,
    closePreviews,
  } = useViewNavigation({ current, colorIds, gradientState, setNotification })

  // Always keep palette-linked stops in sync with the current palette colors
  useEffect(() => {
    const palette = (current ?? []).map((hex, i) => ({ id: colorIds[i], hex }))
    syncPaletteColors(palette)
  }, [current, colorIds, syncPaletteColors])

  const handleShare = useCallback(async () => {
    const colors = current ?? []
    if (colors.length === 0) return
    
    const success = await copyShareUrl(colors, lockedStates)
    if (success) {
      setNotification('link copied to clipboard!')
    } else {
      setNotification('failed to copy link')
    }
  }, [current, lockedStates, setNotification])

  const openOpenDialog = useCallback(() => {
    captureOpenDialogFocus()
    handleOpen()
  }, [captureOpenDialogFocus, handleOpen])

  const closeOpenDialog = useCallback(() => {
    setIsOpenDialog(false)
    restoreOpenDialogFocus()
  }, [restoreOpenDialogFocus, setIsOpenDialog])

  const openSaveDialog = useCallback(() => {
    captureSaveDialogFocus()
    handleSave()
  }, [captureSaveDialogFocus, handleSave])

  const closeSaveDialog = useCallback(() => {
    setIsSaveDialog(false)
    restoreSaveDialogFocus()
  }, [restoreSaveDialogFocus, setIsSaveDialog])

  const handleExport = useCallback(() => {
    if (activeView === 'gradient') {
      setIsGradientExportDialog(true)
    } else {
      setExportInitialView('selecting')
      setIsExportDialog(true)
    }
  }, [activeView, setExportInitialView, setIsExportDialog, setIsGradientExportDialog])

  const handlePickColor = useCallback(async () => {
    if ((current ?? []).length >= MAX_COLORS) return
    if (hasEyeDropper) {
      const hex = await pickColorNative()
      if (hex) addPickedColor(hex)
    } else {
      colorInputRef.current?.click()
    }
  }, [current, addPickedColor])

  const {
    activePresetId,
    applyPreset,
    handlePresetSelect,
    rerollPreset,
    cyclePreset,
  } = usePresetControl({ current, lockedStates, onApplyPalette: applyPresetColors, onNeedsConfirmation: setPendingPreset })

  const closeAllDialogs = useCallback(() => {
    closeDialogs()
    closeColorEditing()
    closeDocs()
    if (isWelcomeOpen) dismissWelcome()
    setShowHistory(false)
    closePreviews()
    closeSwapMode()
  }, [closeDialogs, closeColorEditing, closeDocs, isWelcomeOpen, dismissWelcome, setShowHistory, closePreviews, closeSwapMode])

  const handleToggleDocs = useCallback(() => {
    setDocsEntry(null)
    toggleDocs()
  }, [toggleDocs])

  const handleWelcomeHelp = useCallback(() => {
    setDocsEntry({ tab: 'help', page: 'getting-started' })
    dismissWelcome()
    window.setTimeout(toggleDocs, 0)
  }, [dismissWelcome, toggleDocs])

  // Keep this list in sync with closeAllDialogs above.
  // showHistory is intentionally excluded — shortcuts still work while the history panel is open.
  const isAnyDialogOpen =
    isAnyDialogStateOpen ||
    isColorEditingOpen ||
    showDocs ||
    isWelcomeOpen ||
    showPreviewOverlay ||
    showGradientPreviewOverlay ||
    swapMode

  useKeyboardShortcuts({
    onAddColor: addColor,
    onUndo: undo,
    onRedo: redo,
    onOpen: openOpenDialog,
    onSave: openSaveDialog,
    onShare: handleShare,
    onExport: handleExport,
    onImageExport: handleImageExport,
    onRerollAll: rerollAll,
    onToggleLock: toggleLockAt,
    onCycleTheme: cycleTheme,
    onToggleHints: toggleHints,
    onToggleContrast: toggleContrast,
    onCycleContrastTab: () => cycleContrastTabRef.current?.cycleTab(),
    onDeleteColor: deleteAt,
    onRerollColor: rerollAt,
    onEditColor: openEdit,
    onCycleCVD: () => cycleCVDRef.current?.cycle(),
    onCycleRelationship: cycleRelationship,
    onPickColor: handlePickColor,
    onCyclePreset: cyclePreset,
    onPresetReroll: rerollPreset,
    onViewVariations: openVariations,
    onToggleDocs: handleToggleDocs,
    onToggleSwapMode: toggleSwapMode,
    onToggleHistory: () => setShowHistory(v => !v),
    onToggleHarmony: () => setShowHarmony(v => !v),
    onToggleView: handleToggleView,
    onTogglePreview: handleTogglePreview,
    onToggleExtract: handleToggleExtract,
    onEscape: closeAllDialogs,
    colorCount: (current ?? []).length,
    isDialogOpen: isAnyDialogOpen,
    isPaletteView: activeView === 'palette',
  })

  return (
    <>
      {/* SVG filters for Firefox/Waterfox compatibility - must be in same document */}
      <CVDFilters />

      {/* One snapshot boundary keeps every theme-painted surface in the same wipe frame. */}
      <div id="theme-transition-root">
      {/* Wrapper for CVD filter application (Firefox workaround) */}
      <div id="cvd-wrapper" className="min-h-screen p-8 flex flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-4 w-full max-w-4xl">
          {storageFailed && (
            <p role="status" className="font-mono text-xs text-center">
              browser storage failed. some changes may only last this session. export your palette before closing.
            </p>
          )}
          <Header showControls={!isWelcomeOpen} cvdRef={cycleCVDRef} onToggleDocs={handleToggleDocs} />
          <AnimatePresence initial={false}>
            {activeView === 'palette' && (
              <motion.div
                key="controls"
                initial={prefersReducedMotion ? false : { height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1, transition: { duration: prefersReducedMotion ? 0 : 0.2 } }}
                exit={{ height: 0, opacity: 0, transition: { duration: prefersReducedMotion ? 0 : 0.12 } }}
                className="w-full flex justify-center"
                style={{ overflow: 'hidden' }}
              >
                {/* Reserve the two toolbar rows while the modal blocks interaction. */}
                {isWelcomeOpen ? <div aria-hidden="true" className="h-18" /> : (
                  <Controls
                    onOpen={openOpenDialog}
                    onSave={openSaveDialog}
                    onShare={handleShare}
                    onExport={handleExport}
                    onPresetSelect={handlePresetSelect}
                    onPresetReroll={rerollPreset}
                    activePresetId={activePresetId}
                    onUndo={undo}
                    onRedo={redo}
                    canUndo={canUndo}
                    canRedo={canRedo}
                    canShare={(current ?? []).length > 0}
                    canExport={(current ?? []).length > 0}
                    onPickColor={handlePickColor}
                    canPickColor={(current ?? []).length < MAX_COLORS}
                    onToggleSwapMode={toggleSwapMode}
                    swapMode={swapMode}
                    canSwap={(current ?? []).length >= 2}
                    onPreview={() => setShowPreviewOverlay(v => !v)}
                    canPreview={(current ?? []).length > 0}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Workspace: palette view or gradient view, with tab strip on the right */}
        <div className="relative w-full flex justify-center">
          {/* Vertical tab strip — fixed to right side of viewport */}
          <div className="fixed right-6 top-1/2 -translate-y-1/2 z-30">
            <ViewTabStrip activeView={activeView} onSwitch={handleSwitchView} />
          </div>

          <AnimatePresence initial={false} mode={prefersReducedMotion ? 'sync' : 'wait'}>
            {activeView === 'palette' ? (
              <motion.div
                key="palette-view"
                className="w-full flex flex-col items-center gap-6"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
              >
                <LayoutGroup>
                  <motion.div
                    layout={!prefersReducedMotion}
                    transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
                    className="relative w-full flex justify-center"
                  >
                    <div className={`transition-all duration-300 ease-out reduced-motion-instant ${
                      variationsIndex !== null
                        ? 'opacity-0 scale-[0.98] pointer-events-none absolute'
                        : 'opacity-100 scale-100'
                    }`}>
                      <AnimatedPaletteContainer
                        colors={current ?? []}
                        colorIds={colorIds}
                        navigationEpoch={navigationEpoch}
                        lockedStates={lockedStates}
                        editIndex={variationsIndex !== null ? null : editIndex}
                        onEditStart={openEdit}
                        onEditSave={handleEditSave}
                        onEditCancel={() => setEditIndex(null)}
                        onReroll={rerollAt}
                        onDelete={deleteAt}
                        onToggleLock={toggleLockAt}
                        onViewVariations={openVariations}
                        onAdd={addColor}
                        swapMode={swapMode}
                        swapSelection={swapSelection}
                        onSwapClick={handleSwapClick}
                      />
                    </div>
                    <div className={`transition-all duration-300 ease-out reduced-motion-instant ${
                      variationsIndex !== null
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 scale-[0.98] pointer-events-none absolute'
                    }`}>
                      {variationsIndex !== null && (current ?? [])[variationsIndex] && (
                        <Suspense fallback={<span role="status">loading…</span>}>
                          <ColorVariations
                            sourceColor={(current ?? [])[variationsIndex]!}
                            sourceIndex={variationsIndex}
                            onClose={() => setVariationsIndex(null)}
                            onCopyHex={(hex) => {
                              navigator.clipboard.writeText(hex)
                              setNotification(`copied ${hex}`)
                            }}
                            onReplaceColor={replaceColorFromVariation}
                          />
                        </Suspense>
                      )}
                    </div>
                  </motion.div>

                  {!isWelcomeOpen && (
                    <>
                      <GlobalColorRelationshipSelector
                        currentRelationship={globalRelationship}
                        onRelationshipChange={handleRelationshipChange}
                        onGlobalReroll={rerollAll}
                      />

                      <motion.div
                        layout={!prefersReducedMotion}
                        transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
                        className="w-full"
                      >
                        {!!current?.length && (
                            <HarmonyScore
                              colors={current ?? []}
                              expanded={showHarmony}
                              onToggle={() => setShowHarmony(v => !v)}
                            />
                        )}
                      </motion.div>

                      <motion.div
                        layout={!prefersReducedMotion}
                        transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
                        ref={contrastRef}
                      >
                        <ContrastChecker ref={cycleContrastTabRef} colors={current ?? []} expanded={showContrast} onToggle={toggleContrast} />
                      </motion.div>

                      <motion.div
                        layout={!prefersReducedMotion}
                        transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
                        className="w-full max-w-4xl"
                      >
                        <PaletteHistory
                          history={history}
                          currentIndex={historyIndex}
                          expanded={showHistory}
                          onToggle={() => setShowHistory(v => !v)}
                          onRestore={jumpTo}
                        />
                      </motion.div>
                    </>
                  )}
                </LayoutGroup>
              </motion.div>
            ) : activeView === 'gradient' ? (
              <motion.div
                key="gradient-view"
                className="w-full max-w-4xl"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
              >
                <Suspense fallback={<span role="status">loading…</span>}>
                  <GradientView
                    palette={current ?? []}
                    colorIds={colorIds}
                    gradientState={gradientState}
                    onOpenExport={() => setIsGradientExportDialog(true)}
                    onRedrawGradient={handleRedrawGradient}
                    previewRatio={gradientPreviewRatio}
                    onPreviewRatioChange={setGradientPreviewRatio}
                  />
                </Suspense>
              </motion.div>
            ) : (
              <motion.div
                key="extract-view"
                className="w-full max-w-4xl"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
              >
                <Suspense fallback={<span role="status">loading…</span>}>
                  <ExtractView
                    onAddColors={(colors) => {
                      if (lockedStates.some(Boolean)) {
                        setPendingExtractColors(colors)
                      } else {
                        const next = colors.slice(0, MAX_COLORS)
                        pushFresh(next)
                        handleSwitchView('palette')
                      }
                    }}
                  />
                </Suspense>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {isOpenDialog ? (
          <Suspense fallback={<OverlayLoadingFallback label="loading…" />}>
            <OpenDialog
              palettes={savedPalettes}
              collections={savedCollections}
              onCancel={closeOpenDialog}
              onSelect={(id) => {
                const p = savedPalettes.find((x) => x.id === id)
                if (p) {
                  replacePalette(p.colors, p.colors.map(() => true))
                }
                closeOpenDialog()
              }}
              onRemove={(id) => {
                removePalette(id)
                setSavedPalettes(getSavedPalettes())
              }}
              onPalettesUpdated={() => {
                setSavedPalettes(getSavedPalettes())
              }}
              onCollectionsUpdated={() => {
                setSavedCollections(getCollections())
              }}
            />
          </Suspense>
        ) : null}

        {isSaveDialog ? (
          <Suspense fallback={<OverlayLoadingFallback label="loading…" />}>
            <SaveDialog
              defaultName={`Palette ${new Date().toLocaleString()}`}
              existingTags={getAllTags()}
              collections={savedCollections}
              onCancel={closeSaveDialog}
              onSave={(name, tags, collection) => {
                if (history.length === 0) {
                  closeSaveDialog()
                  return
                }
                const toSave = (current ?? [])
                savePalette(toSave, name, tags, collection)
                setSavedPalettes(getSavedPalettes())
                closeSaveDialog()
              }}
              onCollectionsUpdated={() => setSavedCollections(getCollections())}
            />
          </Suspense>
        ) : null}

        {isExportDialog ? (
          <Suspense fallback={<OverlayLoadingFallback label="loading…" />}>
            <ExportDialog
              colors={current ?? []}
              onCancel={() => setIsExportDialog(false)}
              onCopied={setNotification}
              initialView={exportInitialView}
            />
          </Suspense>
        ) : null}

        {isGradientExportDialog ? (
          <Suspense fallback={<OverlayLoadingFallback label="loading…" />}>
            <GradientExportDialog
              config={gradientState.config}
              aspectRatio={gradientPreviewRatio}
              onCancel={() => setIsGradientExportDialog(false)}
              onCopied={setNotification}
            />
          </Suspense>
        ) : null}

        <ConfirmDialog
          open={pendingExtractColors !== null}
          message="this will replace your palette, including locked colors. continue?"
          confirmLabel="replace"
          onConfirm={() => {
            const next = pendingExtractColors!.slice(0, MAX_COLORS)
            pushFresh(next)
            setPendingExtractColors(null)
            handleSwitchView('palette')
          }}
          onCancel={() => setPendingExtractColors(null)}
        />

        <ConfirmDialog
          open={pendingPreset !== null}
          message="this will replace your current palette. continue?"
          confirmLabel="continue"
          onConfirm={() => {
            applyPreset(pendingPreset!)
            setPendingPreset(null)
          }}
          onCancel={() => setPendingPreset(null)}
        />

        {/* Spacer to clear fixed keyboard hints overlay — taller when panel is open */}
        <div className={`transition-all duration-300 reduced-motion-instant ${showHints ? 'h-[340px]' : 'h-52'}`} aria-hidden="true" />
      </div>

      {/* Bottom fade so content doesn't clash with fixed keyboard hints */}
      <div
        className={`theme-background-surface fixed bottom-0 left-0 right-0 bg-background pointer-events-none z-40 transition-all duration-300 reduced-motion-instant ${showHints ? 'h-[340px]' : 'h-56'}`}
        style={{ maskImage: 'linear-gradient(to top, black, transparent)', WebkitMaskImage: 'linear-gradient(to top, black, transparent)' }}
        aria-hidden="true"
      />

      {/* Fixed elements outside cvd-wrapper to avoid Firefox filter bug */}
      <KeyboardHints visible={showHints} onToggle={toggleHints} colorCount={(current ?? []).length} />
      {isWelcomeOpen ? (
        <FirstVisitWelcome
          open
          onDismiss={dismissWelcome}
          onOpenHelp={handleWelcomeHelp}
        />
      ) : null}

      <NotificationToast message={notification} />
      </div>
      <AnimatePresence>
        {showDocs && (
          <Suspense fallback={<OverlayLoadingFallback label="loading documentation…" />}>
            <DocsOverlay
              onClose={closeDocs}
              initialTab={docsEntry?.tab}
              initialPage={docsEntry?.page}
            />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showPreviewOverlay && (
          <Suspense fallback={<OverlayLoadingFallback label="loading preview…" />}>
            <PalettePreviewOverlay
              key={(current ?? []).join(',')}
              palette={current ?? []}
              onClose={() => setShowPreviewOverlay(false)}
            />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showGradientPreviewOverlay && (
          <Suspense fallback={<OverlayLoadingFallback label="loading…" />}>
            <GradientPreviewOverlay
              config={gradientState.config}
              aspectRatio={gradientPreviewRatio}
              onClose={() => setShowGradientPreviewOverlay(false)}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Hidden color input fallback for non-Chromium browsers */}
      <input
        ref={colorInputRef}
        type="color"
        className="sr-only"
        onChange={(e) => addPickedColor(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
      />

      {/* In reduced mode this opaque veil hides the theme repaint as one coherent frame. */}
      <div className="theme-fade-overlay" aria-hidden="true" />
    </>
  )
}

export default App
