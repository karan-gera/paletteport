import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import type { ColorName } from 'color-name-list/bestof'
import type { Plugin } from 'vite'

const source = 'color-name-list/bestof'
const virtualId = '\0compact-color-names'

// Separate columns compress better than interleaved objects. Rebuild each row
// in place so duplicate colors still resolve to the first match in the scan.
export function colorNameExpression(rows: readonly ColorName[]): string {
  if (!rows.length) throw new Error('empty color-name-list')
  for (const { name, hex } of rows) {
    if (typeof name !== 'string' || !name || name.includes('|') ||
        typeof hex !== 'string' || !/^#[a-f0-9]{6}$/i.test(hex)) {
      throw new Error('unexpected color-name-list record')
    }
  }
  const names = rows.map(row => row.name).join('|')
  const digits = rows.map(row => row.hex.slice(1)).join('')
  return `${JSON.stringify(names)}.split('|').map((name, i) => ({
    name, hex: '#' + ${JSON.stringify(digits)}.slice(i * 6, i * 6 + 6)
  }))`
}

export function compactColorNames(): Plugin {
  return {
    name: 'compact-color-names',
    apply: 'build',
    enforce: 'pre',
    resolveId(id) {
      if (id === source) return virtualId
    },
    async load(id) {
      if (id !== virtualId) return
      const { colornames } = await import('color-name-list/bestof')
      return `export const colornames = ${colorNameExpression(colornames)}
        export default colornames`
    },
    // Add the complete notice after minification, before Rollup hashes the chunk.
    renderChunk: {
      order: 'post',
      handler(code, chunk) {
        if (!chunk.moduleIds.includes(virtualId)) return
        const entry = createRequire(import.meta.url).resolve(source)
        const license = readFileSync(resolve(dirname(entry), '../LICENSE'), 'utf8')
        if (!license.trim() || license.includes('*/')) throw new Error('invalid color-name-list license')
        return `/*! color-name-list\n${license}*/\n${code}`
      },
    },
  }
}
