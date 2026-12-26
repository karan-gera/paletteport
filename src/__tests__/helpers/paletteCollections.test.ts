import { expect, it } from 'vitest'
import { filterLibrary } from '@/helpers/paletteCollections'
import { getSavedPalettes, savePalette, updatePalette, mergePalettes, importPalettesFromFile } from '@/helpers/storage'

const a = { id:'a', name:'Blue sky', tags:['ui','cool'], collection:'work', colors:['#0000ff'], savedAt:'today' }
const b = { id:'b', name:'Sun', tags:['warm','ui'], colors:['#ff0000'], savedAt:'today' }
const filter = (q = '', tags: string[] = [], collection: string | null = null) => filterLibrary([a,b], q, collection, tags)
it('matches tags', () => expect(filter('', ['cool']).filtered).toEqual([a]))
it('allows empty filters', () => expect(filter().filtered).toEqual([a,b]))
it('excludes missing tags', () => expect(filter('', ['none']).filtered).toEqual([]))
it('searches tags without case', () => expect(filter('Ui').filtered).toEqual([a,b]))
it('matches names by substring', () => expect(filter(' SKY ').filtered).toEqual([a]))
it('matches partial tags', () => expect(filter('war').filtered).toEqual([b]))
it('combines name and tag', () => expect(filter('sun',['cool']).filtered).toEqual([]))
it('requires all tags', () => expect(filter('', ['ui','warm']).filtered).toEqual([b]))
it('deduplicates visible tags before filtering', () => expect(filter('', ['warm']).visibleTags).toEqual(['cool','ui','warm']))
it('filters collections', () => expect(filter('', [], 'work').filtered).toEqual([a]))
it('filters unassigned palettes', () => expect(filter('', [], '__none__').filtered).toEqual([b]))
it('hides fading items', () => expect(filterLibrary([a,b],'',null,[],{a:true}).filtered).toEqual([b]))
it('saves tags and permits removal', () => {
  const saved = savePalette(a.colors,a.name,a.tags)
  expect(getSavedPalettes()[0].tags).toEqual(a.tags)
  updatePalette(saved.id,{tags:[]})
  expect(getSavedPalettes()[0].tags).toEqual([])
})
it('loads legacy records', () => {
  localStorage.setItem('color-palette:saved',JSON.stringify([{...a,tags:undefined}]))
  expect(getSavedPalettes()[0].tags).toEqual([])
})
it('preserves tags through file import and merge', async () => {
  const data = await importPalettesFromFile(new File([JSON.stringify({version:'1.0',palettes:[a,b]})],'test.json'))
  mergePalettes(data.palettes)
  expect(getSavedPalettes()).toEqual([a,b])
})
