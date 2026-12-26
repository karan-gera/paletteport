// From the repo root with Playwright Chromium installed:
// node scripts/benchmark-history.mjs 39b15b9 77feb7d
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const ts = require('typescript')
const refs = process.argv.slice(2)
if (refs.length !== 2) throw Error('provide baseline and candidate git revisions')

function compile(ref, name) {
  const source = execFileSync('git', ['show', ref + ':src/helpers/' + name + '.ts'], { encoding: 'utf8' })
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
}

const browser = await chromium.launch()
try {
  console.log('Chromium', browser.version(), refs)
  const page = await browser.newPage()
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto('https://history.test/')
  for (const [i, ref] of refs.entries()) {
    await page.addScriptTag({ content: `{
      const preferences = {}
      ;(function(exports){${compile(ref, 'preferences')}})(preferences)
      window.writer${i} = {}
      ;(function(exports, require){${compile(ref, 'storage')}})(window.writer${i}, () => preferences)
    }` })
  }

  for (const [size, width, count] of [[32, 5, 500], [2050, 10, 8]]) {
    for (const edit of [false, true]) {
      console.log(await page.evaluate(async ({ size, width, count, edit }) => {
        const ids = Array.from({ length: width }, () => crypto.randomUUID())
        const entry = i => ({
          colors: ids.map((_, j) => '#' + (i * width + j).toString(16).padStart(6, '0')),
          ids,
        })
        const history = Array.from({ length: size }, (_, i) => entry(i))
        const sequence = Array.from({ length: count }, (_, i) => edit
          ? [history.slice(0, -1).concat(entry(size + i)), size - 1]
          : [history, size - 2 + i % 2])
        const writers = [window.writer0.persistHistory, window.writer1.createHistoryWriter()]
        const key = 'color-palette:history'
        const original = Storage.prototype.setItem
        const now = Date.now
        let calls = 0
        let time = 1700000000000
        try {
          Storage.prototype.setItem = function (name, value) {
            if (name !== key) throw Error('wrong key')
            calls++
            original.call(this, name, value)
          }
          Date.now = () => time
          // Check every input outside timing. Clear first so identical writes cannot mask a skip.
          for (const args of sequence) {
            time++
            let expected
            for (const write of writers) {
              localStorage.removeItem(key)
              calls = 0
              write(...args)
              const stored = localStorage.getItem(key)
              if (calls !== 1 || !stored || (expected && stored !== expected)) throw Error('write mismatch')
              expected = stored
            }
          }
          const bytes = new TextEncoder().encode(localStorage.getItem(key)).length
          const samples = [[], []]
          // Alternate order, discard the first pair. Measure synchronous calls, excluding disk flush.
          for (let round = 0; round <= 12; round++) {
            for (const k of [round % 2, 1 - round % 2]) {
              await new Promise(resolve => setTimeout(resolve, 25))
              time = 1700000000000
              calls = 0
              const write = writers[k]
              const start = performance.now()
              for (const args of sequence) {
                time++
                write(...args)
              }
              const us = (performance.now() - start) * 1000 / count
              if (calls !== count) throw Error('wrong write count')
              if (round) samples[k].push(us)
            }
          }
          const medianUs = samples.map(values => {
            values.sort((a, b) => a - b)
            return Number(((values[5] + values[6]) / 2).toFixed(2))
          })
          return { size, width, edit, bytes, writesPerBatch: count, medianUs }
        } finally {
          Storage.prototype.setItem = original
          Date.now = now
        }
      }, { size, width, count, edit }))
    }
  }
} finally {
  await browser.close()
}
