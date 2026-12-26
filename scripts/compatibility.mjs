import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, firefox, webkit } from 'playwright'
import { preview } from 'vite'

// Serve two worker revisions without rewriting the production build on disk.
const worker = await readFile('dist/sw.js', 'utf8')
let updating = false
const server = await preview({
  preview: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'compatibility-worker',
    configurePreviewServer(server) {
      server.middlewares.use('/sw.js', (_, response) => {
        response.setHeader('Content-Type', 'application/javascript')
        response.end(updating ? worker.replace("const version = '", "const version = 'next-") : worker)
      })
    },
  }],
})
const base = server.resolvedUrls.local[0]
const colors = '123456-abcdef-cc3344-567890-334455'
const shared = base + '?colors=' + colors

async function fits(locator) {
  await locator.waitFor()
  const element = await locator.elementHandle()
  await element.evaluate(async el => {
    await document.fonts.ready
    await Promise.allSettled(el.getAnimations().map(animation => animation.finished))
  })
  await element.waitForElementState('stable')
  const bounds = await element.evaluate(el => {
    const { left, right, top, bottom } = el.getBoundingClientRect()
    return { left, right, top, bottom, innerWidth, innerHeight,
      scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
  })
  await element.dispose()
  assert.ok(bounds.left >= -1 && bounds.right <= bounds.innerWidth + 1 && bounds.top >= -1 &&
    bounds.bottom <= bounds.innerHeight + 1 && bounds.scrollWidth <= bounds.clientWidth + 1,
    'clipped ' + locator + ' ' + JSON.stringify(bounds))
}

async function shortcuts(page) {
  const panel = page.getByRole('region', { name: 'keyboard shortcuts' })
  await page.keyboard.press('/')
  await fits(panel)
  const heading = panel.getByRole('heading', { name: 'general' })
  assert.ok(await heading.evaluate(el => getComputedStyle(el).color ===
    getComputedStyle(el.parentElement.querySelector('span.text-muted-foreground')).color),
    'shortcut headings use the full muted foreground')
  const element = await panel.elementHandle()
  assert.equal(await panel.evaluate(el => el.tabIndex), 0)
  if (page.viewportSize().width === 640) {
    await page.getByRole('button', { name: /^hide/ }).focus()
    await page.keyboard.press('Shift+Tab')
    assert.ok(await panel.evaluate(el => el === document.activeElement), 'tab into shortcuts')
    // WebKit can paint the focus outline on the next frame.
    await page.waitForFunction(el => {
      const style = getComputedStyle(el)
      return document.documentElement.dataset.theme === 'light' &&
        style.outlineStyle === 'solid' && style.outlineWidth === '2px' &&
        style.outlineColor === getComputedStyle(document.body).color
    }, element)
    assert.ok(await panel.evaluate(el => el.scrollHeight > el.clientHeight))
    await page.keyboard.press('End')
    await page.waitForFunction(el => el.scrollTop > 0 &&
      el.scrollHeight - el.scrollTop <= el.clientHeight + 1, element)
    const last = heading.locator('..')
    assert.ok(await last.evaluate(group => {
      const bounds = group.parentElement.getBoundingClientRect()
      const rect = group.getBoundingClientRect()
      return rect.top >= bounds.top && rect.bottom <= bounds.bottom
    }), 'final shortcut group in view')
  }
  await page.keyboard.press('/')
  await panel.waitFor({ state: 'hidden' })
  assert.ok(await element.evaluate(el => el.inert && el.tabIndex < 0))
  await element.dispose()
}

async function openLibrary(page) {
  const save = page.getByRole('dialog', { name: 'save palette' })
  await page.getByRole('button', { name: 'save', exact: true }).click()
  const name = save.locator('#save-palette-name')
  await name.fill('zoom check')
  await name.press('Enter')
  await save.waitFor({ state: 'hidden' })
  // Change the workspace so a successful load must restore the saved palette.
  await page.getByRole('button', { name: 'add color' }).click()
  const sixth = page.locator('[data-palette-color-id]').nth(5)
  await sixth.waitFor()
  const dialog = page.getByRole('dialog', { name: 'open palette' })
  await page.getByRole('button', { name: 'open', exact: true }).click()
  await fits(dialog)
  await fits(dialog.locator('[data-slot="dialog-close"]'))
  await dialog.getByText('zoom check', { exact: true }).waitFor()
  await dialog.getByRole('button', { name: 'load', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  await sixth.waitFor({ state: 'detached' })
  const restored = await page.locator('#palette-container .cvd-color').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('aria-label')))
  assert.deepEqual(restored, colors.split('-').map(hex => 'unlock color #' + hex))
}

async function gradientExport(page) {
  await page.getByRole('button', { name: 'export', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'export gradient' })
  await fits(dialog)
  const close = dialog.getByRole('button', { name: 'close' })
  await fits(close)
  const png = dialog.getByRole('button', { name: /^png/i })
  await png.focus()
  await fits(png)
  await close.click()
  await dialog.waitFor({ state: 'hidden' })
}

async function workspace(page) {
  const button = name => page.getByRole('button', { name, exact: true })
  const welcome = page.getByRole('dialog', { name: /welcome to/i })
  await page.goto(base)
  await fits(welcome)
  await button('start exploring').click()
  await welcome.waitFor({ state: 'hidden' })
  await page.keyboard.press('a')
  await page.locator('[data-palette-color-id]').waitFor()
  await page.goto(shared + '&locked=0-0-0-0-0')
  const swatch = page.locator('#palette-container .cvd-color').first()
  await swatch.waitFor()
  assert.equal(await swatch.evaluate(el => getComputedStyle(el).transitionDuration), '0s')
  for (const font of ['Fragment Mono', 'DM Serif Display']) {
    const status = await page.evaluate(async name => {
      await document.fonts.ready
      const face = [...document.fonts].find(face => face.family.includes(name) && face.style === 'normal')
      if (!face) throw new Error('missing font ' + name)
      if (face.status === 'loaded') return 'loaded'
      // font-display: optional can time out under load. Check the same source
      // independently without changing the font used by the application.
      const rule = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).find(rule =>
        rule instanceof CSSFontFaceRule && rule.style.fontFamily.includes(name) &&
        rule.style.fontStyle !== 'italic')
      if (rule?.style.getPropertyValue('font-display') !== 'optional') {
        throw new Error('font did not load ' + name)
      }
      await new FontFace(name, rule.style.getPropertyValue('src')).load()
      return 'optional fallback, source decoded'
    }, font)
    console.log(font, status)
  }
  await shortcuts(page)
  await openLibrary(page)

  const actions = page.locator('#palette-container [data-palette-control]')
  assert.equal(await actions.count(), 25)
  assert.ok(await actions.evaluateAll(nodes => {
    const boxes = nodes.map(node => node.getBoundingClientRect())
    return boxes.every((a, i) => a.left >= 0 && a.right <= innerWidth &&
      boxes.slice(i + 1).every(b => a.right <= b.left || b.right <= a.left ||
        a.bottom <= b.top || b.bottom <= a.top))
  }), 'overlapping palette actions')
  await button('add color').click()
  await page.locator('[data-palette-color-id]').nth(5).waitFor()
  await page.keyboard.press('z')
  await page.locator('[data-palette-color-id]').nth(5).waitFor({ state: 'detached' })
  await button('unlock color #123456').click()
  await button('lock color #123456').waitFor()
  await button('share').click()
  await page.getByText('link copied to clipboard!', { exact: true }).first().waitFor()
  if (page.context().browser().browserType() === chromium) {
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), shared + '&locked=0-1-1-1-1')
  }
  const dialog = page.getByRole('dialog', { name: 'export palette' })
  await button('export').click()
  await fits(dialog)
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: /adobe ase/i }).click(),
  ])
  assert.equal(download.suggestedFilename(), 'palette.ase')
  assert.equal((await readFile(await download.path())).toString('ascii', 0, 4), 'ASEF')
  const confirmation = page.getByRole('dialog', { name: 'export complete' })
  await confirmation.waitFor()
  await page.keyboard.press('Escape')
  await confirmation.waitFor({ state: 'hidden' })

  for (const mode of ['deuteranopia', 'protanopia', 'tritanopia', 'achromatopsia']) {
    await page.keyboard.press('Shift+t')
    await page.waitForFunction(id => {
      const circle = document.querySelector('#palette-container .cvd-color')
      return document.getElementById(id) && getComputedStyle(circle).filter.includes(id)
    }, 'cvd-' + mode)
  }
  await page.reload()
  await swatch.waitFor()
  assert.equal(await page.locator('html').getAttribute('data-cvd'), 'achromatopsia')
  assert.equal(await page.getByRole('dialog').count(), 0)
  for (const [view, target] of [
    ['gradient', page.getByLabel('gradient angle in degrees')],
    ['extract', page.locator('input[type=file]')],
    ['palette', swatch],
  ]) {
    await button('switch to ' + view + ' view').click()
    await target.waitFor({ state: 'attached' })
    if (view === 'gradient') await gradientExport(page)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), view)
  }
}

async function offline(context, page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  updating = true
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update())
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).waiting)
  await page.close()
  const next = await context.newPage()
  await next.goto(shared + '&locked=0-0-0-0-0')
  await next.waitForFunction(async () => {
    const keys = (await caches.keys()).filter(key => key.startsWith('paletteport-shell-'))
    return keys.length === 1 && keys[0].startsWith('paletteport-shell-next-')
  })
  await context.setOffline(true)
  await next.reload()
  await next.getByLabel('lock color #123456', { exact: true }).waitFor()
  updating = false
}

try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch()
    try {
      console.log(engine.name(), browser.version())
      for (const zoom of [100, 125, 150, 200]) {
        const viewport = { width: Math.round(128000 / zoom), height: Math.round(80000 / zoom) }
        console.log(zoom + '% equivalent', viewport)
        const context = await browser.newContext({ viewport, colorScheme: 'light', reducedMotion: 'reduce' })
        context.setDefaultTimeout(30000)
        if (engine === chromium) await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        const page = await context.newPage()
        const errors = []
        context.on('weberror', error => errors.push(error.error().message))
        await workspace(page)
        if (zoom === 200) await offline(context, page)
        assert.deepEqual(errors, [])
        await context.close()
        console.log('passed')
      }
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
