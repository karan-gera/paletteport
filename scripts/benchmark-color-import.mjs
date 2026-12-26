// node scripts/benchmark-color-import.mjs [baseline-dist] (after npm run build)
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { colornames } from 'color-name-list/bestof'
import { chromium } from 'playwright'
import { preview } from 'vite'

const browser = await chromium.launch()
const servers = []

async function setup(outDir) {
  const files = readdirSync(join(outDir, 'assets')).filter(file => /^colorNaming-.*\.js$/.test(file))
  assert.equal(files.length, 1)
  const path = '/assets/' + files[0]
  const bytes = readFileSync(join(outDir, path))
  const gzip = gzipSync(bytes)
  console.log(outDir, { raw: bytes.length, gzip: gzip.length, brotli: brotliCompressSync(bytes).length })
  const server = await preview({
    configFile: false,
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'serve-gzipped-names',
      configurePreviewServer({ middlewares }) {
        middlewares.use((req, res, next) => {
          if (req.url.split('?')[0] !== path) return next()
          res.writeHead(200, { 'Content-Type': 'text/javascript', 'Content-Encoding': 'gzip' })
          res.end(gzip)
        })
      },
    }],
  })
  servers.push(server)
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const url = server.resolvedUrls.local[0] + '?colors=ff0000-abcdef'
  return { page, url, path, size: gzip.length, samples: [] }
}

async function sample({ page, url, path, size, samples }, round) {
  await page.goto(url)
  await page.locator('#cvd-wrapper').waitFor()
  await page.waitForTimeout(60)
  const result = await page.evaluate(async file => {
    const start = performance.now()
    const api = await import(file)
    const end = performance.now()
    const requests = performance.getEntriesByType('resource').filter(e => e.startTime >= start)
    return {
      requests: requests.map(e => e.name),
      size: requests[0]?.encodedBodySize,
      elapsed: end - start,
      afterResponse: end - requests[0]?.responseEnd,
      name: api.getColorName('#33e3f1').name,
    }
  }, path + '?round=' + round)
  assert.deepEqual(result.requests, [new URL(path + '?round=' + round, url).href])
  assert.equal(result.size, size)
  assert.equal(result.name, 'Brain Freeze')
  if (round >= 4) samples.push(result)
}

try {
  const variants = []
  for (const dir of [process.argv[2], 'dist'].filter(Boolean)) variants.push(await setup(dir))
  for (let round = 0; round < 24; round++) {
    for (const variant of variants.reverse()) await sample(variant, round)
  }
  const colors = [...colornames.map(c => c.hex), '#33e3f1', '#00ffff', '#ff00ff']
  let reference
  for (const { samples, path, page } of variants) {
    for (const key of ['elapsed', 'afterResponse']) {
      const times = samples.map(s => s[key]).sort((a, b) => a - b)
      console.log(path, key, 'median ms', ((times[9] + times[10]) / 2).toFixed(2))
    }
    const results = await page.evaluate(async ({ path, colors }) => {
      const { getColorName } = await import(path + '?round=23')
      return colors.map(getColorName)
    }, { path, colors })
    if (reference) assert.deepEqual(results, reference)
    reference = results
  }
} finally {
  await browser.close()
  for (const server of servers) await server.close()
}
