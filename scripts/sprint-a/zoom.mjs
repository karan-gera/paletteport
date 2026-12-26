import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const base = new URL(process.argv[2])
assert.equal(base.hostname, '127.0.0.1')
const extension = await mkdtemp(join(tmpdir(), 'paletteport-zoom-'))
let context
try {
  await writeFile(join(extension, 'manifest.json'), JSON.stringify({
    manifest_version: 3, name: 'Local zoom check', version: '1',
    background: { service_worker: 'zoom.js' },
  }))
  await writeFile(join(extension, 'zoom.js'), 'chrome.runtime.onInstalled.addListener(() => {})')
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
  })
  context.setDefaultTimeout(10000)
  const page = context.pages()[0]
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker')
  const session = await context.newCDPSession(page)
  console.log((await session.send('Browser.getVersion')).product)
  const button = name => page.getByRole('button', { name, exact: true })
  const key = name => page.keyboard.press(name)
  await page.goto(base.href)
  await button('start exploring').click()
  base.search = '?colors=123456-abcdef-cc3344-567890-334455&locked=0-0-0-0-0'
  for (const factor of [1, 1.25, 1.5, 2]) {
    await page.goto(base.href)
    await page.locator('[data-palette-color-id]').nth(4).waitFor()
    const actual = await worker.evaluate(async zoom => {
      const [tab] = await chrome.tabs.query({ active: true })
      await chrome.tabs.setZoom(tab.id, zoom)
      return chrome.tabs.getZoom(tab.id)
    }, factor)
    assert.ok(Math.abs(actual - factor) < 0.001)
    await page.waitForFunction(z => Math.abs(devicePixelRatio - z) < 0.001, factor)
    const size = await page.evaluate(() => [innerWidth, innerHeight])
    assert.ok(Math.abs(size[0] - 1280 / factor) <= 1 && Math.abs(size[1] - 800 / factor) <= 1)
    console.log({ actual, size })
    await key('/')
    const panel = page.getByRole('region', { name: 'keyboard shortcuts' })
    await fits(panel)
    await page.getByRole('button', { name: /^hide/ }).focus()
    await key('Shift+Tab')
    assert.ok(await panel.evaluate(el => el === document.activeElement))
    await key('End')
    await page.waitForFunction(el => el.scrollHeight - el.scrollTop <= el.clientHeight + 1,
      await panel.elementHandle())
    await key('/')
    await panel.waitFor({ state: 'hidden' })
    assert.equal(await page.locator('[data-palette-color-id]').count(), 5)
    await button('add color').click()
    await page.locator('[data-palette-color-id]').nth(5).waitFor()
    const save = button('save')
    for (let i = 0; i < 80 && !await save.evaluate(el => el === document.activeElement); i++) {
      await key('Tab')
    }
    await focused(save)
    await key('Enter')
    const dialog = page.getByRole('dialog', { name: 'save palette' })
    await fits(dialog)
    const { nodes } = await session.send('Accessibility.getFullAXTree')
    const visible = nodes.filter(node => !node.ignored)
    const root = visible.find(node => node.role.value === 'dialog' && node.name.value === 'save palette')
    assert.ok(root)
    const descendants = new Set(root.childIds)
    const byId = new Map(nodes.map(node => [node.nodeId, node]))
    for (const id of descendants) {
      for (const child of byId.get(id).childIds ?? []) descendants.add(child)
    }
    const controls = visible.filter(node => descendants.has(node.nodeId))
    for (const [role, name] of [['textbox', 'name'], ['combobox', 'collection'], ['button', 'save']]) {
      assert.ok(controls.some(node => node.role.value === role && node.name.value === name), name)
    }
    const name = dialog.getByRole('textbox', { name: 'name', exact: true })
    const order = [
      dialog.getByRole('group', { name: 'tags' }).getByRole('textbox'),
      dialog.getByRole('combobox', { name: 'collection', exact: true }),
      ...['new', 'cancel', 'save', 'close'].map(label =>
        dialog.getByRole('button', { name: label, exact: true })),
    ]
    await focused(name)
    for (const direction of ['Tab', 'Shift+Tab']) {
      for (const control of [...order, name]) {
        await key(direction)
        await focused(control)
      }
      order.reverse()
    }
    await key('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await page.waitForFunction(el => document.activeElement === el, await save.elementHandle())
    await focused(save)
    console.log('passed', factor)
  }
} finally {
  await context?.close()
  await rm(extension, { recursive: true, force: true })
}

async function fits(locator) {
  await locator.waitFor()
  const element = await locator.elementHandle()
  await element.evaluate(async el => {
    await document.fonts.ready
    await Promise.allSettled(el.getAnimations().map(animation => animation.finished))
  })
  await element.waitForElementState('stable')
  assert.ok(await element.evaluate(el => {
    const { left, top, right, bottom } = el.getBoundingClientRect()
    return left >= -1 && top >= -1 && right <= innerWidth + 1 && bottom <= innerHeight + 1 &&
      el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1
  }), String(locator))
}

async function focused(locator) {
  const result = await locator.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect()
    const hit = document.elementFromPoint(x + width / 2, y + height / 2)
    return { focused: el === document.activeElement, visible: el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      hit: el.contains(hit), x, y, width, height }
  })
  assert.ok(result.focused && result.visible && result.hit, String(locator) + JSON.stringify(result))
}
