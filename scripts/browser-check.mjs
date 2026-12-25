import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const base = server.resolvedUrls.local[0]
const profile = await mkdtemp(join(tmpdir(), 'paletteport-'))
const browser = await chromium.launch()
const waitForApp = page => page.locator('#cvd-wrapper').waitFor({ timeout: 12000 })

async function performanceSample() {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const session = await page.context().newCDPSession(page)
  await session.send('Network.enable')
  await session.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8,
  })
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.addInitScript(() => {
    window.metrics = { cls: 0, blocking: 0, lcp: 0 }
    for (const type of ['layout-shift', 'longtask', 'largest-contentful-paint']) {
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          if (type === 'layout-shift' && !e.hadRecentInput) window.metrics.cls += e.value
          if (type === 'longtask') window.metrics.blocking += Math.max(0, e.duration - 50)
          if (type === 'largest-contentful-paint') window.metrics.lcp = e.startTime
        }
      }).observe({ type, buffered: true })
    }
  })
  await page.goto(base)
  await waitForApp(page)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
  const metrics = await page.evaluate(() => ({
    ...window.metrics, nodes: document.querySelectorAll('*').length,
    resources: [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
      .map(r => ({ url: r.name, size: r.transferSize })),
  }))
  const { resources, ...sample } = metrics
  sample.transfer = resources.reduce((sum, r) => sum + r.size, 0)
  sample.js = 0
  for (const { url } of resources) {
    const path = new URL(url).pathname
    if (path.endsWith('.js')) sample.js += gzipSync(await readFile('dist' + path)).length
  }
  await page.close()
  console.log(sample)
  return sample
}

async function storage(mode) {
  const page = await browser.newPage()
  await page.addInitScript(mode => {
    localStorage.setItem('color-palette:first-visit-welcome', '1')
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (mode === 'full' || (key === 'color-palette:saved' && !window.retry))
        throw new DOMException('quota', 'QuotaExceededError')
      write.call(this, key, value)
    }
    if (mode === 'blocked') Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('blocked', 'SecurityError') },
    })
  }, mode)
  await page.goto(base)
  await waitForApp(page)
  if (mode === 'blocked') await page.getByRole('button', { name: 'start exploring' }).click()
  await page.keyboard.press('a')
  await page.locator('[aria-label^="lock color"]').first().waitFor()
  await page.keyboard.press('s')
  const name = page.locator('#save-palette-name')
  await name.fill('draft')
  await name.press('Enter')
  await page.getByText('palette not saved.', { exact: false }).waitFor()
  assert.equal(await name.inputValue(), 'draft')
  if (mode === 'quota') {
    await page.evaluate(() => { window.retry = true })
    await name.press('Enter')
    await name.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('color-palette:saved'))[0].name), 'draft')
  }
  await page.close()
  console.log('storage', mode, 'passed')
}

async function offline() {
  let context = await chromium.launchPersistentContext(profile)
  try {
    let page = await context.newPage()
    await page.goto(base)
    await page.getByRole('button', { name: 'start exploring' }).click()
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 })
    await context.setOffline(true)
    await page.reload()
    await waitForApp(page)
    await page.getByLabel('switch to extract view').click()
    await page.locator('input[type=file]').setInputFiles('public/og-image.png')
    await page.getByText(/extracted colors/).waitFor()
    console.log('warm offline and worker passed')
    await context.close()
    context = await chromium.launchPersistentContext(profile, { offline: true })
    page = await context.newPage()
    await page.goto(base + '?colors=336699-ff0000&locked=1-0')
    await page.getByLabel('unlock color #336699', { exact: true }).waitFor()
    await page.getByLabel('lock color #ff0000', { exact: true }).waitFor()
    await page.getByLabel('copy color #ff0000 in different formats').waitFor()
    console.log('cold offline share passed')
  } finally { await context.close() }
}

try {
  const samples = []
  for (let i = 0; i < 3; i++) samples.push(await performanceSample())
  for (const mode of ['quota', 'full', 'blocked']) await storage(mode)
  await offline()
  for (const [key, limit] of Object.entries({ js: 175000, transfer: 275000, nodes: 700, lcp: 2500, cls: 0.05, blocking: 200 })) {
    const values = samples.map(s => s[key]).sort((a,b) => a - b)
    const value = ['js', 'transfer', 'nodes'].includes(key) ? values[2] : values[1]
    assert.ok(value < limit && (key !== 'lcp' || value > 0), key + ' measured ' + value + ', limit ' + limit)
  }
} finally {
  await browser.close()
  await server.close()
  await rm(profile, { recursive: true, force: true })
}
