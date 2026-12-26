import { gzipSync } from 'node:zlib'
import type { OutputChunk } from 'rollup'

type Chunk = Pick<OutputChunk, 'fileName' | 'isEntry' | 'imports' | 'code'> & {
  modules: Record<string, { renderedLength: number }>
}

// Measure each static resource separately, as the browser budget does.
// Dynamic requests (including those triggered at mount) remain a browser check.
export function startupProfile(chunks: Chunk[]) {
  const files = new Map(chunks.map(chunk => [chunk.fileName, chunk]))
  const pending = new Set(chunks.filter(chunk => chunk.isEntry).map(chunk => chunk.fileName))
  const groups = new Map<string, number>()
  let gzipBytes = 0
  for (const name of pending) {
    const chunk = files.get(name)
    if (!chunk) throw new Error(`missing static chunk: ${name}`)
    gzipBytes += gzipSync(chunk.code).length
    for (const dependency of chunk.imports) pending.add(dependency)
    for (const [id, { renderedLength }] of Object.entries(chunk.modules)) {
      const paths = id.replaceAll('\\', '/').split('/node_modules/')
      const group = paths.length === 1 ? 'app + runtime' : paths.at(-1)!.split('/')[0]
      groups.set(group, (groups.get(group) ?? 0) + renderedLength)
    }
  }
  return { gzipBytes, groups: [...groups].sort((a, b) => b[1] - a[1]) }
}
