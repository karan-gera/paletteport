import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('verify a disposable build and reject drift, stale workers and links', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'paletteport-fixture-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  cpSync('dist', join(cwd, 'dist'), { recursive: true })
  for (const file of ['build-offline.mjs', 'service-worker.js']) {
    cpSync('scripts/' + file, join(cwd, 'scripts', file))
  }
  const run = (...args) => execFileSync(process.execPath, [join(import.meta.dirname, 'artifact.mjs'), ...args],
    { cwd, encoding: 'utf8', stdio: 'pipe' })
  writeFileSync(join(cwd, 'trusted.json'), run())
  assert.match(run('trusted.json'), /verified/)
  const card = join(cwd, 'dist/og-image.png')
  rmSync(card)
  assert.throws(() => run(), /missing og-image.png/)
  cpSync('dist/og-image.png', card)
  const html = join(cwd, 'dist/index.html')
  const original = readFileSync(html, 'utf8')
  writeFileSync(html, original.replace(/src="[^"]+\.js"/, 'src="/missing.js"'))
  assert.throws(() => run(), /missing entry asset/)
  writeFileSync(html, original.replace(/src="[^"]+\.js"/, 'src="/favicon.svg"'))
  assert.throws(() => run(), /incorrect entry type/)
  writeFileSync(html, original.replace(/href="[^"]+\.css"/, 'href="/index.html"'))
  assert.throws(() => run(), /incorrect entry type/)
  writeFileSync(html, original.replaceAll('og-image.png', 'missing.png'))
  assert.throws(() => run(), /og:image/)
  writeFileSync(html, original)
  const extra = join(cwd, 'dist/extra.txt')
  writeFileSync(extra, 'unexpected')
  assert.throws(() => run('trusted.json'), /artifact differs/)
  rmSync(extra)
  linkSync(html, extra)
  assert.throws(() => run(), /unexpected link/)
  rmSync(extra)
  symlinkSync('index.html', extra)
  assert.throws(() => run(), /unexpected link/)
  rmSync(extra)
  appendFileSync(join(cwd, 'dist/index.html'), '<!-- changed -->')
  assert.throws(() => run(), /stale service worker/)
})
