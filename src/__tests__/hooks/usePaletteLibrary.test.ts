import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { getSavedPalettes, saveCollection, savePalette } from '@/helpers/storage'
import { useDialogState } from '@/hooks/useDialogState'
import { usePaletteLibrary } from '@/hooks/usePaletteLibrary'

function setup(current?: string[]) {
  const replacePalette = vi.fn()
  const { result } = renderHook(() => {
    const dialogs = useDialogState()
    return { dialogs, ...usePaletteLibrary(dialogs, { current, replacePalette }) }
  })
  return { result, replacePalette }
}

it('saves metadata and restores a selected palette with every color locked', () => {
  const colors = ['#112233', '#445566']
  const { result, replacePalette } = setup(colors)
  act(() => result.current.openSave())
  expect(result.current.dialogs.isSaveDialog).toBe(true)
  const collection = saveCollection('work')
  act(() => result.current.saveDialogProps.onCollectionsUpdated())
  expect(result.current.openDialogProps.collections).toEqual([collection])
  act(() => result.current.saveDialogProps.onSave('dawn', ['sky'], 'work'))
  expect(result.current.dialogs.isAnyOpen).toBe(false)
  act(() => result.current.openLibrary())
  const [saved] = result.current.openDialogProps.palettes
  expect(saved).toMatchObject({ colors, name: 'dawn', tags: ['sky'], collection: 'work' })
  act(() => result.current.openDialogProps.onSelect(saved.id))
  expect(replacePalette).toHaveBeenCalledWith(colors, [true, true])
  expect(result.current.dialogs.isAnyOpen).toBe(false)
})

it('refreshes the open list after imports and removals and ignores stale selections', () => {
  const { result, replacePalette } = setup()
  act(() => result.current.openLibrary())
  const { id } = savePalette(['#abcdef'])
  act(() => result.current.openDialogProps.onPalettesUpdated())
  expect(result.current.openDialogProps.palettes).toHaveLength(1)
  act(() => result.current.openDialogProps.onRemove(id))
  expect(result.current.openDialogProps.palettes).toEqual([])
  act(() => result.current.openDialogProps.onSelect(id))
  expect(replacePalette).not.toHaveBeenCalled()
  expect(result.current.dialogs.isAnyOpen).toBe(false)
})

it('closes without saving when there is no current palette', () => {
  const { result } = setup()
  act(() => result.current.openSave())
  act(() => result.current.saveDialogProps.onSave())
  expect(result.current.dialogs.isAnyOpen).toBe(false)
  expect(getSavedPalettes()).toEqual([])
})
