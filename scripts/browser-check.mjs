import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { checkOfflineUpgrade } from './offline-upgrade.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const base = server.resolvedUrls.local[0]
const profile = await mkdtemp(join(tmpdir(), 'paletteport-'))
const browser = await chromium.launch()
const waitForApp = page => page.locator('#cvd-wrapper').waitFor({ timeout: 12000 })

async function performanceSample(query, returning) {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  if (returning) {
    await page.addInitScript(() => localStorage.setItem('color-palette:first-visit-welcome', '1'))
  }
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
  await page.goto(base + query)
  await waitForApp(page)
  if (query) assert.equal(await page.locator("[data-palette-color-id]").count(), 5)
  if (returning) await page.getByLabel('choose preset').waitFor()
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

async function welcomeStartup() {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await page.goto(base + '?colors=123456-abcdef&locked=1-0')
  const start = page.getByRole('button', { name: 'start exploring' })
  await start.waitFor()
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await start.evaluate(el => el === document.activeElement))
  const toolbar = page.getByLabel('choose preset')
  assert.equal(await toolbar.count(), 0)
  const palette = page.locator('#palette-container')
  const before = await palette.boundingBox()
  await page.keyboard.press('Enter')
  await toolbar.waitFor()
  await page.getByLabel('unlock color #123456').waitFor()
  assert.equal((await palette.boundingBox()).y, before.y)
  await page.keyboard.press('a')
  await page.locator('[data-palette-color-id]').nth(2).waitFor()
  await page.keyboard.press('h')
  await page.getByLabel('restore palette snapshot 1', { exact: true }).waitFor()
  await page.close()
  console.log('welcome focus, shared palette layout, shortcuts and history passed')
}

async function storage(mode) {
  const page = await browser.newPage()
  await page.addInitScript(mode => {
    localStorage.setItem('color-palette:first-visit-welcome', '1')
    const keyToFail = mode === 'collection' ? 'color-palette:collections' : 'color-palette:saved'
    const write = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (mode === 'full' || (key === keyToFail && !window.retry))
        throw new DOMException('quota', 'QuotaExceededError')
      write.call(this, key, value)
    }
    if (mode === 'blocked') for (const key of ['localStorage', 'sessionStorage']) Object.defineProperty(window, key, {
      get() { throw new DOMException('blocked', 'SecurityError') },
    })
  }, mode)
  await page.goto(base)
  await waitForApp(page)
  if (mode === 'blocked') await page.getByRole('button', { name: 'start exploring' }).click()
  await page.keyboard.press('a')
  await page.locator('[aria-label^="lock color"]').first().waitFor()
  if (mode === 'blocked' || mode === 'full') await page.getByText(/browser storage failed/).waitFor()
  await page.keyboard.press('s')
  const name = page.locator('#save-palette-name')
  await name.fill('draft')
  if (mode === 'collection') {
    await page.getByRole('button', { name: 'new', exact: true }).click()
    const collection = page.getByLabel('new collection name')
    await collection.fill('work')
    await page.getByRole('dialog').getByRole('button', { name: 'save', exact: true }).click()
    await page.getByText(/collection not saved/).waitFor()
    assert.equal(await page.evaluate(() => localStorage.getItem('color-palette:saved')), null)
    await page.evaluate(() => { window.retry = true })
    await collection.press('Enter')
    await name.press('Enter')
    await name.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('color-palette:saved'))[0].collection), 'work')
    await page.close()
    return
  }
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

async function historyReload() {
  const page = await browser.newPage({ serviceWorkers: 'block', reducedMotion: 'reduce' })
  await page.addInitScript(() => localStorage.setItem('color-palette:first-visit-welcome', '1'))
  await page.goto(base + '?colors=123456-abcdef-334455&locked=1-0-0')
  const locked = page.getByLabel('unlock color #123456', { exact: true })
  const middle = page.getByLabel('lock color #abcdef', { exact: true })
  await locked.waitFor()
  await middle.waitFor()
  await page.keyboard.press('Shift+Digit2')
  await middle.waitFor({ state: 'detached' })
  await locked.waitFor()
  await page.keyboard.press('z')
  await middle.waitFor()
  await locked.waitFor()
  assert.equal(new URL(page.url()).search, '')

  // Restoring the current colors alone would lose the redo branch.
  await page.reload()
  // History persists colors and IDs. Locks belong to the current page session.
  const restored = page.getByLabel('lock color #123456', { exact: true })
  await restored.waitFor()
  await middle.waitFor()
  await page.keyboard.press('Shift+z')
  await middle.waitFor({ state: 'detached' })
  await restored.waitFor()
  await page.getByLabel('lock color #334455', { exact: true }).waitFor()
  assert.equal(await page.locator('[data-palette-color-id]').count(), 2)
  await page.close()
  console.log('shared palette deletion, undo and redo across reload passed')
}

async function nameRetry() {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await page.addInitScript(() => localStorage.setItem('color-palette:first-visit-welcome', '1'))
  let attempts = 0
  await page.route('**/colorNaming-*.js', route => ++attempts === 1 ? route.abort() : route.continue())
  await page.goto(base + '?colors=ff0000-abcdef')
  await page.locator('span[title="red"]').waitFor()
  const failed = page.waitForEvent('requestfailed', request => /\/colorNaming-/.test(request.url()))
  await page.mouse.move(10, 10)
  await failed
  await page.mouse.move(200, 200, { steps: 10 })
  assert.equal(attempts, 1)
  await page.keyboard.press('Shift')
  await page.locator('span[title="Red"]').waitFor()
  assert.equal(attempts, 2)
  await page.close()
  console.log('color name retry passed')
}

async function pickerRetry(keyboard) {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await page.route('**/PickerPopover-*.js', route => route.abort(), { times: 1 })
  await page.goto(base + '?colors=123456-abcdef')
  await page.getByRole('button', { name: 'start exploring' }).click()
  await page.getByLabel('edit color #123456').click()
  const retry = page.getByRole('button', { name: 'try again' })
  await retry.waitFor()
  const input = page.getByLabel('hex value for #123456')
  await input.fill('ff0000')
  if (keyboard) {
    await page.keyboard.press('Shift+Tab')
    await page.waitForTimeout(120)
    assert.ok(await retry.evaluate(el => el === document.activeElement))
    await page.keyboard.press('Enter')
  } else {
    await retry.click({ delay: 120 })
  }
  const picker = page.getByLabel('open color picker')
  await picker.waitFor()
  assert.ok(await input.evaluate(el => el === document.activeElement))
  assert.equal(await input.inputValue(), 'ff0000')
  await picker.click()
  await page.getByRole('slider').first().waitFor()
  assert.equal(await input.inputValue(), 'ff0000')
  await page.close()
  console.log('picker retry', keyboard ? 'keyboard' : 'pointer', 'passed')
}

async function extraction() {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  await page.goto(base)
  await page.getByRole('button', { name: 'start exploring' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.keyboard.press('a')
  await page.locator('[aria-label^="lock color"]').first().waitFor()
  await page.route('**/SaveDialog-*.js', route => route.abort('aborted'), { times: 1 })
  const failed = page.waitForEvent('requestfailed', request => /\/SaveDialog-.*\.js$/.test(request.url()))
  await page.keyboard.press('s')
  assert.equal((await failed).failure()?.errorText, 'net::ERR_ABORTED')
  await page.getByText('try again', { exact: true }).click()
  await page.locator('#save-palette-name').waitFor()
  await page.keyboard.press('Escape')
  await page.getByLabel('switch to extract view').click()
  const input = page.locator('input[type=file]')
  await input.waitFor({ state: 'attached' })
  await input.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') })
  await page.getByText(/could not load image/).waitFor()
  await page.route('**/extraction.worker-*.js', route => route.abort(), { times: 1 })
  await input.setInputFiles('public/og-image.png')
  await page.getByText(/extraction unavailable/).waitFor()
  // Delay a worker response to keep cancellation deterministic.
  await page.route('**/extraction.worker-*.js', route => route.fulfill({
    contentType: 'application/javascript', body: 'self.onmessage = () => {}',
  }))
  await input.setInputFiles('public/og-image.png')
  await page.getByRole('button', { name: 'cancel', exact: true }).click()
  await page.getByText(/extracting colors/).waitFor({ state: 'hidden' })
  await input.setInputFiles('public/og-image.png')
  await page.getByText(/extracting colors/).waitFor()
  await page.unroute('**/extraction.worker-*.js')
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 3840
    canvas.height = 2160
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#336699'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve))
    const files = new DataTransfer()
    files.items.add(new File([blob], 'large.png', { type: 'image/png' }))
    const input = document.querySelector('input[type=file]')
    input.files = files.files
    await new Promise(resolve => setTimeout(resolve, 100))
    window.tasks = []
    new PerformanceObserver(list => window.tasks.push(...list.getEntries().map(e => e.duration)))
      .observe({ type: 'longtask' })
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.getByLabel('#336699', { exact: true }).waitFor()
  await page.waitForTimeout(300)
  const tasks = await page.evaluate(() => window.tasks)
  console.log('6x extraction long tasks', tasks)
  assert.deepEqual(tasks, [])
  await input.setInputFiles({
    name: 'swatch.svg', mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#cc3311"/></svg>'),
  })
  await page.getByLabel('#cc3311', { exact: true }).waitFor()
  console.log('svg worker extraction passed')
  await page.close()
}

async function offline() {
  let context = await chromium.launchPersistentContext(profile)
  try {
    let page = await context.newPage()
    await page.goto(base)
    await page.getByRole('button', { name: 'start exploring' }).click()
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 })
    const asset = await context.newPage()
    const response = await asset.goto(base + 'og-image.png')
    assert.match(response.headers()['content-type'], /^image\/png/)
    await asset.close()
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
  for (const returning of [false, true]) {
    for (const query of ['', '?colors=123456-abcdef-cc3344-567890-334455']) {
      console.log(returning ? 'returning' : 'first visit', query || 'blank')
      const samples = []
      for (let i = 0; i < 3; i++) samples.push(await performanceSample(query, returning))
      for (const [key, limit] of Object.entries({ js: 175000, transfer: 275000, nodes: 700, lcp: 2500, cls: 0.05, blocking: 200 })) {
        const values = samples.map(s => s[key]).sort((a,b) => a - b)
        const value = ['js', 'transfer', 'nodes'].includes(key) ? values[2] : values[1]
        assert.ok(value < limit && (key !== 'lcp' || value > 0), key + ' measured ' + value + ', limit ' + limit)
      }
    }
  }
  await welcomeStartup()
  for (const mode of ['quota', 'collection', 'full', 'blocked']) await storage(mode)
  await historyReload()
  await nameRetry()
  await pickerRetry(false)
  await pickerRetry(true)
  await extraction()
  await offline()
  await checkOfflineUpgrade(browser)
} finally {
  await browser.close()
  await server.close()
  await rm(profile, { recursive: true, force: true })
}
