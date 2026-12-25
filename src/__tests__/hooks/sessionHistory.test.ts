import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useHistory } from '@/hooks/useHistory'
import { persistHistory, loadPersistedHistory } from '@/helpers/storage'

const entry = (n: number) => ({ colors: ['#123456'], ids: [String(n)] })
const session = (count = 0) => renderHook(() => useHistory({
  initialHistory: Array.from({length: count}, (_, i) => entry(i)), initialIndex: count - 1,
}))
it('starts without a current entry', () => expect(session().result.current.current).toBeUndefined())
it('captures the first snapshot', () => {
  const {result} = session()
  act(() => result.current.push(entry(0)))
  expect(result.current.current).toEqual(entry(0))
})
it('preserves distinct identities even for matching colors', () => {
  const {result} = session(1)
  act(() => result.current.push(entry(1)))
  expect(result.current.history).toEqual([entry(0),entry(1)])
})
it('restores snapshots by index', () => {
  const {result} = session(3)
  act(() => result.current.jumpTo(1))
  expect(result.current.current).toEqual(entry(1))
})
it('keeps later entries on navigation', () => {
  const {result} = session(3)
  act(() => result.current.jumpTo(0))
  expect(result.current.canRedo).toBe(true)
  expect(result.current.history).toHaveLength(3)
})
it('cuts a new branch on edit', () => {
  const {result} = session(3)
  act(() => { result.current.undo(); result.current.push(entry(4)) })
  expect(result.current.history).toEqual([entry(0),entry(1),entry(4)])
})
it('keeps the cursor synchronized across batches', () => {
  const {result} = session(4)
  act(() => { result.current.undo(); result.current.undo(); result.current.redo() })
  expect(result.current.index).toBe(2)
  expect(result.current.current).toEqual(entry(2))
})
it('restores a saved cursor', () => {
  persistHistory([entry(1),entry(2)],0)
  expect(loadPersistedHistory()?.index).toBe(0)
})
it('preserves persisted order', () => {
  persistHistory([entry(2),entry(1)],1)
  expect(loadPersistedHistory()?.history).toEqual([entry(2),entry(1)])
})
it('caps persisted sessions at 2048 and shifts the cursor', () => {
  persistHistory(Array.from({length:2049},(_,i)=>entry(i)),2048)
  const restored = loadPersistedHistory()
  expect(restored?.history).toHaveLength(2048)
  expect(restored?.history[0]).toEqual(entry(1))
  expect(restored?.index).toBe(2047)
})
it('expires selection while retaining history', () => {
  localStorage.setItem('color-palette:history', JSON.stringify({version:2,history:[entry(0)],index:0,savedAt:1}))
  expect(loadPersistedHistory()).toEqual({history:[entry(0)],index:-1})
})
it('rejects malformed snapshots', () => {
  localStorage.setItem('color-palette:history',JSON.stringify({version:2,history:[{colors:[],ids:['a']}],index:0}))
  expect(loadPersistedHistory()).toBeNull()
})
