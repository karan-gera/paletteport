// Run from the candidate root after npm run build. Never modify dist.
import { JSDOM } from 'jsdom'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [expected, ...extra] = process.argv.slice(2)
assert(!extra.length, 'usage: node scripts/sprint-a/artifact.mjs [trusted-manifest.json]')
assert(lstatSync('dist').isDirectory())
const files = new Map()
function collect(dir) {
  for (const name of readdirSync(join('dist', dir)).sort()) {
    const path = dir ? dir + '/' + name : name
    const entry = lstatSync(join('dist', path))
    if (entry.isDirectory()) collect(path)
    else {
      assert(entry.isFile() && entry.nlink === 1, 'unexpected link or special file: ' + path)
      files.set(path, createHash('sha256').update(readFileSync(join('dist', path))).digest('hex'))
    }
  }
}
collect('')
for (const path of ['index.html', 'sw.js', 'favicon.svg', 'og-image.png', 'CNAME']) assert(files.has(path), 'missing ' + path)

assert.equal(readFileSync('dist/CNAME', 'utf8').trim(), 'paletteport.app')
const { document } = new JSDOM(readFileSync('dist/index.html', 'utf8'), {
  url: 'https://paletteport.app/',
}).window
for (const selector of ['script[type="module"][src]', 'link[rel="stylesheet"]']) {
  const entries = document.querySelectorAll(selector)
  assert(entries.length, 'missing entry ' + selector)
  for (const entry of entries) {
    const url = new URL(entry.src || entry.href)
    assert.equal(url.origin, 'https://paletteport.app')
    assert(files.has(url.pathname.slice(1)), 'missing entry asset ' + url.pathname)
    assert.match(url.pathname, entry.src ? /^\/assets\/[^/]+\.js$/ : /^\/assets\/[^/]+\.css$/, 'incorrect entry type')
  }
}
for (const key of ['og:image', 'twitter:image']) {
  const tags = document.querySelectorAll(`meta[property="${key}"],meta[name="${key}"]`)
  assert.equal(tags.length, 1, key)
  assert.equal(tags[0].content, 'https://paletteport.app/og-image.png', key)
}

// Regenerate using the candidate's own worker generator, never the live build.
const root = mkdtempSync(join(tmpdir(), 'paletteport-verify-'))
try {
  cpSync('dist', join(root, 'dist'), { recursive: true })
  cpSync('scripts/service-worker.js', join(root, 'scripts/service-worker.js'))
  execFileSync(process.execPath, [join(process.cwd(), 'scripts/build-offline.mjs')], { cwd: root })
  assert(readFileSync(join(root, 'dist/sw.js')).equals(readFileSync('dist/sw.js')), 'stale service worker')
} finally {
  rmSync(root, { recursive: true, force: true })
}
if (expected) {
  assert.deepEqual(Object.fromEntries(files), JSON.parse(readFileSync(expected, 'utf8')), 'artifact differs from trusted manifest')
  console.log('verified', files.size, 'files')
} else console.log(JSON.stringify(Object.fromEntries(files), null, 2))
