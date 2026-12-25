import { useCallback, useState } from 'react'
import { getCollections, getSavedPalettes, removePalette, savePalette } from '@/helpers/storage'
import type { UseDialogStateReturn } from './useDialogState'
import { useFocusReturn } from './useFocusReturn'
import type { UsePaletteColorsReturn } from './usePaletteColors'

export function usePaletteLibrary(
  { handleOpen, handleSave, setIsOpenDialog, setIsSaveDialog, savedPalettes, setSavedPalettes }: UseDialogStateReturn,
  { current, replacePalette }: Pick<UsePaletteColorsReturn, 'current' | 'replacePalette'>,
) {
  const [collections, setCollections] = useState(getCollections)
  const refreshCollections = () => setCollections(getCollections())
  const refreshPalettes = () => setSavedPalettes(getSavedPalettes())
  const { captureFocus: captureOpen, restoreFocus: restoreOpen } = useFocusReturn()
  const { captureFocus: captureSave, restoreFocus: restoreSave } = useFocusReturn()

  const openLibrary = useCallback(() => {
    captureOpen()
    handleOpen()
  }, [captureOpen, handleOpen])

  const closeLibrary = useCallback(() => {
    setIsOpenDialog(false)
    restoreOpen()
  }, [restoreOpen, setIsOpenDialog])

  const openSave = useCallback(() => {
    captureSave()
    handleSave()
  }, [captureSave, handleSave])

  const closeSave = useCallback(() => {
    setIsSaveDialog(false)
    restoreSave()
  }, [restoreSave, setIsSaveDialog])

  function select(id: string) {
    const palette = savedPalettes.find(p => p.id === id)
    if (palette) replacePalette(palette.colors, palette.colors.map(() => true))
    closeLibrary()
  }

  function remove(id: string) {
    removePalette(id)
    refreshPalettes()
  }

  function save(name?: string, tags?: string[], collection?: string) {
    if (current) {
      savePalette(current, name, tags, collection)
      refreshPalettes()
    }
    closeSave()
  }

  return {
    openLibrary, openSave,
    openDialogProps: {
      palettes: savedPalettes, collections, onCancel: closeLibrary, onSelect: select,
      onRemove: remove, onPalettesUpdated: refreshPalettes, onCollectionsUpdated: refreshCollections,
    },
    saveDialogProps: {
      collections, onCancel: closeSave, onSave: save, onCollectionsUpdated: refreshCollections,
    },
  }
}
