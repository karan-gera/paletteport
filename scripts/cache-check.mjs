// Run after npm run build. Only the temporary copy changes during update tests.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

const root = await mkdtemp(join(tmpdir(), 'paletteport-cache-'))
const dist = join(root, 'dist')
const fontRequests = []
const shellKeys = page => page.evaluate(async () =>
  (await caches.keys()).filter(key => key.startsWith('paletteport-shell-')))
const inter = '/fonts/preview/inter-latin-variable.woff2'

async function checkFonts(page) {
  assert.deepEqual(fontRequests, [], 'preview font requested during setup or repeat visit')
  await page.keyboard.press('f')
  await page.getByRole('button', { name: 'ui elements', exact: true }).click()
  await page.getByRole('button', { name: 'inter', exact: true }).click()
  await page.waitForFunction(() => document.fonts.check('400 16px Inter'))
  assert.deepEqual(fontRequests, [inter])
  assert.ok(await page.evaluate(async url => !!await caches.match(url), inter))
  await page.context().setOffline(true)
  await page.reload()
  await page.locator('#cvd-wrapper').waitFor()
  const response = page.waitForResponse(r => r.url().endsWith(inter))
  await page.keyboard.press('f')
  assert.ok((await response).fromServiceWorker())
  await page.waitForFunction(() => document.fonts.check('400 16px Inter'))
  await page.context().setOffline(false)
}

async function changeBuild(page, html, expectedTitle) {
  const [previous] = await shellKeys(page)
  await writeFile(join(dist, 'index.html'), html)
  execFileSync(process.execPath, ['scripts/build-offline.mjs'], { cwd: root })
  const context = page.context()
  const registration = await page.evaluateHandle(async () => {
    const current = await navigator.serviceWorker.ready
    return current.update()
  })
  // Check the actual registration synchronously on each poll. An async predicate
  // can return a truthy promise while cache.addAll is still downloading.
  await page.waitForFunction(current => current.waiting?.state === 'installed', registration)
  const keys = await shellKeys(page)
  assert.equal(keys.length, 2)
  assert.ok(keys.includes(previous))
  const url = page.url()
  // The new worker must be able to boot without the server after the last tab closes.
  await context.setOffline(true)
  await page.close()
  const next = await context.newPage()
  assert.ok((await next.goto(url)).fromServiceWorker())
  await next.locator('#cvd-wrapper').waitFor()
  assert.equal(await next.title(), expectedTitle)
  assert.deepEqual(await shellKeys(next), keys.filter(key => key !== previous))
  assert.equal(await next.evaluate(() => localStorage.getItem('color-palette:preview-ui-font')), 'inter')
  await context.setOffline(false)
  return next
}

let server, browser
try {
  await cp('dist', dist, { recursive: true })
  await cp('scripts', join(root, 'scripts'), { recursive: true })
  const assets = await readdir(join(dist, 'assets'))
  for (const asset of assets.filter(file => /\.(css|js)$/.test(file))) {
    assert.match(asset, /-[\w-]{8}\.(css|js)$/)
  }
  server = await preview({
    root, configFile: false, preview: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'observe-fonts',
      configurePreviewServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url.startsWith('/fonts/preview/')) fontRequests.push(req.url)
          next()
        })
      },
    }],
  })
  browser = await chromium.launch()
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(server.resolvedUrls.local[0] + '?colors=123456-abcdef-cc3344-567890-334455')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.evaluate(() => localStorage.setItem('color-palette:first-visit-welcome', '1'))
  const hits = []
  page.on('response', r => { if (r.fromServiceWorker()) hits.push(new URL(r.url()).pathname) })
  assert.ok((await page.reload()).fromServiceWorker())
  await page.locator('#cvd-wrapper').waitFor()
  for (const ext of ['js', 'css']) {
    assert.ok(hits.some(path => path.startsWith('/assets/index-') && path.endsWith('.' + ext)))
  }
  const descriptions = await page
    .locator('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]')
    .evaluateAll(tags => tags.map(tag => tag.content))
  assert.equal(descriptions.length, 3)
  for (const copy of descriptions) {
    assert.doesNotMatch(copy, /unlimited|no limits/i)
    assert.match(copy, /up to 10 colors/i)
  }
  await checkFonts(page)
  const original = await readFile('dist/index.html', 'utf8')
  const title = await page.title()
  const initial = await shellKeys(page)
  const updated = await changeBuild(page, original.replace('<title>', '<title>updated '), 'updated ' + title)
  const restored = await changeBuild(updated, original, title)
  assert.deepEqual(await shellKeys(restored), initial)
  console.log('hashed assets, repeat navigation, on-demand and offline fonts, update and rollback passed')
} finally {
  await browser?.close()
  await server?.close()
  await rm(root, { recursive: true, force: true })
}
