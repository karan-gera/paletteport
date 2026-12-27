import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import ts from 'typescript'

const source = readFileSync(process.argv[2] ?? 'src/helpers/extractFromImage.ts', 'utf8')
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
})

async function measure() {
  let seed = 42
  function randomByte() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed >>> 24
  }

  for (const kind of ['noise', 'ramp', 'flat']) {
    const pixels = new Uint8ClampedArray(150 * 150 * 4)
    for (let i = 0; i < pixels.length / 4; i++) {
      const x = i % 150
      const y = Math.floor(i / 150)
      const rgb = kind === 'noise' ? [randomByte(), randomByte(), randomByte()]
        : kind === 'ramp' ? [x, y, (x + y) >> 1] : [x % 4 * 80, 32, 64]
      pixels.set([...rgb, 255], i * 4)
    }

    const run = typeof quantizeSampledPixels === 'function'
      ? () => quantizeSampledPixels(pixels)
      : () => quantizeImagePixels(sampleImagePixels(pixels), 10)
    const palette = run()
    for (let i = 0; i < 10; i++) run()
    const times = []
    const batch = kind === 'flat' ? 20 : 3
    for (let i = 0; i < 31; i++) {
      const start = performance.now()
      for (let j = 0; j < batch; j++) run()
      times.push((performance.now() - start) / batch)
    }
    times.sort((a, b) => a - b)
    postMessage({ kind, medianMs: times[15], p95Ms: times[29], palette })
  }
  postMessage(null)
}

const browser = await chromium.launch()
try {
  console.log(browser.version())
  const page = await browser.newPage()
  await page.route('http://benchmark.test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto('http://benchmark.test/')
  const samples = await page.evaluate(code => new Promise((resolve, reject) => {
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' })
    const results = []
    worker.onerror = event => reject(new Error(event.message))
    worker.onmessage = ({ data }) => data ? results.push(data) : resolve(results)
  }), outputText + '\n(' + measure.toString() + ')()')
  console.log(JSON.stringify(samples))
} finally {
  await browser.close()
}
