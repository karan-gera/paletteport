import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const assets = readdirSync('dist', { recursive: true })
  .filter(path => /^(assets\/|fonts\/|index\.html$|favicon\.svg$)/.test(path) && /\.(js|css|woff2|svg|html)$/.test(path))
  .sort()
const source = readFileSync('scripts/service-worker.js', 'utf8')
const hash = createHash('sha256').update(source)
for (const path of assets) hash.update(path).update(readFileSync('dist/' + path))
const version = hash.digest('hex').slice(0, 20)
writeFileSync('dist/sw.js', `const version = '${version}'\nconst assets = ${JSON.stringify(assets)}\n${source}`)
