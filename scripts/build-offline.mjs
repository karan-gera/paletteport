import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { dirname, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const assets = readdirSync('dist', { recursive: true })
  .map(path => path.split(sep).join('/'))
  .filter(path => /^(assets\/|fonts\/|index\.html$|favicon\.svg$)/.test(path) && /\.(js|css|woff2|svg|html)$/.test(path))
  .sort()
for (const required of [/^assets\/index-.*\.js$/, /\.css$/, /\.woff2$/, /extraction\.worker-.*\.js$/]) {
  assert.ok(assets.some(path => required.test(path)), 'missing offline asset ' + required)
}
const naming = assets.filter(path => /^assets\/colorNaming-.*\.js$/.test(path))
assert.equal(naming.length, 1, 'expected one offline color naming chunk')
const entry = createRequire(import.meta.url).resolve('color-name-list/bestof')
const notice = readFileSync(resolve(dirname(entry), '../LICENSE'), 'utf8')
assert.ok(readFileSync('dist/' + naming[0], 'utf8').includes(notice), 'missing color-name-list license')

const source = readFileSync('scripts/service-worker.js', 'utf8')
const hash = createHash('sha256').update(source)
for (const path of assets) hash.update(path).update(readFileSync('dist/' + path))
const version = hash.digest('hex').slice(0, 20)
writeFileSync('dist/sw.js', `const version = '${version}'\nconst assets = ${JSON.stringify(assets)}\n${source}`)
