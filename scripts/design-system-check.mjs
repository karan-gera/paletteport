import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' })
  page.setDefaultTimeout(10000)
  const requests = []
  page.on('request', request => {
    if (request.resourceType() === 'script' && request.url().includes('DesignSystemPreview')) {
      requests.push(request.url())
    }
  })
  await page.addInitScript(() => localStorage.setItem('color-palette:first-visit-welcome', '1'))
  const url = new URL(process.argv[2] ?? 'http://localhost:5173/')
  url.searchParams.set('colors', '000000-ffffff-123456')
  await page.goto(url.href)
  await page.locator('[data-palette-index]').first().waitFor()
  const palette = () => page.locator('[data-palette-control="circle"]').evaluateAll(
    controls => controls.map(el => el.getAttribute('aria-label')),
  )
  const original = await palette()
  assert.equal(original.length, 3)
  await page.keyboard.press('f')
  const preview = page.getByRole('dialog', { name: 'palette preview' })
  const activate = name => preview.getByRole('button', { name, exact: true }).press('Enter')
  const role = name => preview.getByRole('combobox', { name, exact: true })
  await preview.locator('[data-overlay-initial-focus]:focus').waitFor()
  assert.equal(requests.length, 0)
  await activate('design system')
  const initial = await role('light text').inputValue()
  assert.ok(requests.length > 0)

  const light = preview.getByRole('region', { name: 'light preview' })
  const dark = preview.getByRole('region', { name: 'dark preview' })
  assert.equal(await preview.locator('details[open]').count(), 0)
  await light.locator('summary').getByText(/all 6 contrast checks pass/).waitFor()
  const darkChecks = await dark.innerText()
  await role('light text').selectOption('#ffffff')
  assert.match(await light.locator('summary').innerText(), /checks fail/)
  async function expand(row) {
    await row.press('Enter')
    assert.ok(await row.evaluate(el => {
      const style = getComputedStyle(el)
      return style.outlineWidth === '2px' && style.outlineColor === style.color
    }), 'expanded row has a visible foreground outline')
  }
  await expand(light.locator('summary'))
  assert.match(await light.locator('li').first().innerText(), /fail/)
  await expand(preview.getByText('suggested button pairs', { exact: true }))
  await preview.getByRole('button', { name: /#000000 on #ffffff/ }).press('Enter')
  assert.equal(await role('light button').inputValue(), '#ffffff')
  assert.equal(await role('light button text').inputValue(), '#000000')
  assert.equal(await light.getByText('read guide').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)')
  assert.equal(await dark.innerText(), darkChecks)

  await activate('dark')
  await role('dark border').selectOption('#123456')
  await activate('mosaic')
  await activate('design system')
  await activate('light')
  assert.equal(await role('light text').inputValue(), '#ffffff')
  await activate('reset light')
  assert.equal(await role('light text').inputValue(), initial)
  await activate('dark')
  assert.equal(await role('dark border').inputValue(), '#123456')

  await page.setViewportSize({ width: 640, height: 400 })
  await dark.waitFor()
  assert.equal(await light.isVisible(), false)
  await activate('light')
  await light.waitFor()
  assert.equal(await dark.isVisible(), false)
  assert.ok(await preview.evaluate(el => [...el.querySelectorAll('section, select')].every(node =>
    node.getBoundingClientRect().right <= innerWidth + 1)))
  await page.setViewportSize({ width: 1280, height: 800 })
  await dark.waitFor()

  async function download(format) {
    const pending = page.waitForEvent('download')
    await activate('download ' + format)
    const file = await pending
    assert.equal(file.suggestedFilename(), 'design-tokens.' + format)
    return readFile(await file.path(), 'utf8')
  }
  const css = await download('css')
  const json = JSON.parse(await download('json'))
  assert.equal(json.light.text.$value.hex, initial)
  assert.equal(json.dark.border.$value.hex, '#123456')
  for (const mode of ['light', 'dark']) {
    const block = css.split('[data-theme="' + mode + '"] {')[1].split('}')[0]
    assert.equal(Object.keys(json[mode]).length, 6)
    for (const [key, token] of Object.entries(json[mode])) {
      const name = key === 'onPrimary' ? 'on-primary' : key
      assert.ok(block.includes('--color-' + name + ': ' + token.$value.hex + ';'))
    }
  }
  await page.keyboard.press('Escape')
  await preview.waitFor({ state: 'hidden' })
  assert.deepEqual(await palette(), original)
  console.log('design system preview and token downloads passed')
} finally {
  await browser.close()
}
