import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15000)
  const session = await page.context().newCDPSession(page)
  const tree = async () => (await session.send('Accessibility.getFullAXTree')).nodes.filter(node => !node.ignored)
  let delayed = false
  await page.route('**/*ContrastResults*', async route => {
    delayed = true
    await new Promise(resolve => setTimeout(resolve, 900))
    await route.continue()
  })
  const key = value => page.keyboard.press(value)
  const focused = selector => page.locator(`${selector}:focus`).first().waitFor()
  const button = name => page.getByRole('button', { name, exact: true })
  const tabTo = async locator => {
    for (let i = 0; i < 75; i++) {
      if (await locator.evaluate(el => el === document.activeElement)) return
      await key('Tab')
    }
    assert.fail('unreachable ' + locator)
  }
  // Exercise the native picker result path without opening an OS sampling session.
  await page.addInitScript(() => {
    window.EyeDropper = class {
      async open() { return { sRGBHex: '#123456' } }
    }
  })
  await page.goto(process.argv[2] ?? 'http://localhost:5173/')
  await tabTo(button('start exploring'))
  await key('Enter')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await key('a')
  await key('a')
  const circle = page.locator('[data-palette-control="circle"]').first()
  assert.equal(await circle.evaluate(el => getComputedStyle(el).transitionDuration), '0s')
  // Sample the actual theme tokens in sRGB, including the gray workspace.
  for (let i = 0; i < 3; i++) {
    const sample = await page.evaluate(() => {
      const styles = getComputedStyle(document.documentElement)
      const ctx = document.createElement('canvas').getContext('2d')
      function luminance(token) {
        ctx.fillStyle = styles.getPropertyValue(token).trim()
        ctx.fillRect(0, 0, 1, 1)
        const v = ctx.getImageData(0, 0, 1, 1).data[0] / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      }
      const a = luminance('--background')
      const b = luminance('--muted-foreground')
      return { theme: document.documentElement.dataset.theme, ratio: (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05) }
    })
    console.log(sample)
    assert.ok(sample.ratio >= 4.5)
    await key('t')
    await page.waitForFunction(previous => document.documentElement.dataset.theme !== previous, sample.theme)
  }
  await key('c')
  await page.locator('[role="status"][aria-live="polite"]').filter({ hasText: /link/ }).waitFor({ state: 'attached' })
  for (const shortcut of ['s', 'o']) {
    await key(shortcut)
    const dialog = page.getByRole('dialog', { name: shortcut === 's' ? 'save palette' : 'open palette' })
    await dialog.waitFor()
    const unnamed = (await tree()).filter(node => ['textbox', 'button', 'combobox'].includes(node.role.value) && !node.name?.value)
    console.log(shortcut, 'unnamed controls', unnamed.map(node => node.role.value))
    for (const direction of ['Shift+Tab', 'Tab']) {
      await key(direction)
      assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)))
    }
    await key('Escape')
    await dialog.waitFor({ state: 'hidden' })
  }
  const edit = page.locator('[data-palette-control="edit"]').first()
  await tabTo(edit)
  assert.equal(await edit.evaluate(el => getComputedStyle(el).outlineStyle), 'solid')
  await key('Space')
  const hex = page.getByRole('textbox', { name: /hex value/ })
  await hex.waitFor()
  await focused('input')
  const alert = page.getByRole('alert').filter({ hasText: 'enter six hex digits' })
  const submitIncompleteHex = async () => {
    await hex.selectText()
    await page.keyboard.type('abc')
    await key('Enter')
    await alert.waitFor()
    assert.equal(await hex.getAttribute('aria-invalid'), 'true')
  }
  const assertCorrected = async () => {
    assert.match(await hex.inputValue(), /^[a-f0-9]{6}$/i)
    assert.equal(await hex.getAttribute('aria-invalid'), 'false')
    assert.equal(await alert.count(), 0)
  }
  await submitIncompleteHex()
  await button('open color picker').waitFor()
  await key('Shift+Tab')
  await focused('[aria-label="open color picker"]')
  await key('Enter')
  const picker = page.getByRole('dialog', { name: 'color picker' })
  await picker.waitFor()
  await tabTo(picker.getByRole('slider', { name: 'hue' }))
  assert.deepEqual(await picker.getByRole('slider').evaluateAll(nodes => nodes.map(el => el.ariaLabel)),
    ['hue', 'saturation', 'lightness'])
  assert.deepEqual((await tree()).filter(node => node.role.value === 'slider').map(node => node.name.value),
    ['hue', 'saturation', 'lightness'])
  await key('ArrowRight')
  await assertCorrected()
  await key('Escape')
  await focused('[aria-label="open color picker"]')
  await key('Tab')
  await focused('input')
  await submitIncompleteHex()
  await key('Shift+Tab')
  await key('Shift+Tab')
  await focused('[aria-label="pick color from screen"]')
  await key('Enter')
  await page.waitForFunction(() => document.querySelector('input[aria-label^="hex value"]').value === '123456')
  await assertCorrected()
  await key('Tab')
  await key('Tab')
  await focused('input')
  await key('Tab')
  await focused('[aria-label="cancel color edit"]')
  await key('Tab')
  await focused('[aria-label="save color edit"]')
  await key('Enter')
  await focused('[data-palette-control="edit"]')
  await key('Tab')
  await key('Tab')
  await key('Tab')
  await focused('[data-palette-control="variations"]')
  await key('Enter')
  await button('back').waitFor()
  assert.ok(!(await tree()).some(node => node.name?.value.startsWith('lock color')))
  await key('Tab')
  await focused('[aria-label^="replace with"]')
  await key('Escape')
  await focused('[data-palette-control="variations"]')
  await key('f')
  const preview = page.getByRole('dialog', { name: 'palette preview' })
  await preview.waitFor()
  await focused('[data-overlay-initial-focus]')
  for (const direction of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 15; i++) {
      await key(direction)
      assert.ok(await preview.evaluate(el => el.contains(document.activeElement)))
    }
  }
  await tabTo(button('title design'))
  await key('Enter')
  const headline = page.getByRole('button', { name: /^edit headline/ })
  await tabTo(headline)
  await key('Enter')
  await focused('input[aria-label="headline"]')
  await key('Escape')
  await focused('[aria-label^="edit headline"]')
  await key('Escape')
  await focused('[data-palette-control="variations"]')
  await key('k')
  await page.getByRole('tab', { name: 'vs backgrounds' }).waitFor()
  assert.ok(delayed)
  await page.waitForFunction(() => document.documentElement.scrollHeight - innerHeight - scrollY < 2)
  await key('Shift+k')
  await page.getByRole('table', { name: 'contrast between palette colors' }).waitFor()
  assert.equal((await tree()).filter(node => node.role.value === 'columnheader').length, 2)
  await key('k')
  await key('g')
  const add = button('add gradient stop')
  await add.waitFor()
  await tabTo(add)
  await key('Enter')
  await focused('[data-stop-position="50"]')
  await key('ArrowRight')
  await focused('[data-stop-position="51"]')
  await key('Enter')
  await focused('[aria-label="stop hex"]')
  await key('Escape')
  await focused('[data-stop-position="51"]')
  await key('Shift+Tab')
  await key('Enter')
  await focused('[aria-label="add gradient stop"]')
  assert.equal(await page.locator('[data-stop-position]').count(), 2)
  await key('x')
  await tabTo(button('browse for an image'))
  const chooser = page.waitForEvent('filechooser')
  await key('Space')
  await (await chooser).setFiles('public/og-image.png')
  const swatch = page.locator('button[aria-pressed][aria-label^="#"]').first()
  await tabTo(swatch)
  const selected = await swatch.getAttribute('aria-pressed')
  await key('Space')
  assert.notEqual(await swatch.getAttribute('aria-pressed'), selected)
  console.log('keyboard smoke passed')
} finally {
  await browser.close()
}
