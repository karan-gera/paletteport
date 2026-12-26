import { gzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { startupProfile } from '../../../scripts/startup-profile'

function chunk(fileName: string, imports: string[], id: string) {
  return {
    fileName, code: fileName, imports, isEntry: fileName === 'app.js',
    modules: { [id]: { renderedLength: 10 } },
  }
}

it('counts each static chunk once through cycles and excludes lazy tools', () => {
  const profile = startupProfile([
    chunk('app.js', ['ui.js', 'common.js'], '/src/main.tsx'),
    chunk('ui.js', ['common.js'], 'C:\\node_modules\\@radix-ui\\react-slot\\index.js'),
    chunk('common.js', ['ui.js'], '/node_modules/pkg/node_modules/@radix-ui/react-tooltip/index.js'),
    chunk('lazy.js', [], '/node_modules/recharts/index.js'),
  ])
  expect(profile.gzipBytes).toBe(['app.js', 'ui.js', 'common.js']
    .reduce((sum, name) => sum + gzipSync(name).length, 0))
  expect(profile.groups).toEqual([['@radix-ui', 20], ['app + runtime', 10]])
})

it('reports missing chunks instead of undercounting the graph', () => {
  expect(() => startupProfile([chunk('app.js', ['missing.js'], '/src/main.tsx')]))
    .toThrow('missing static chunk: missing.js')
})
