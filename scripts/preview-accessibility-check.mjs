import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    localStorage.setItem('color-palette:theme', 'light')
    localStorage.setItem('color-palette:first-visit-welcome', '1')
  })
  const url = new URL(process.argv[2] ?? 'http://localhost:5173/')
  url.searchParams.set('colors', '101010-222222-333333')
  await page.goto(url.href)
  await page.locator('[data-palette-index]').first().waitFor()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  await page.keyboard.press('f')
  const preview = page.getByRole('dialog', { name: 'palette preview' })
  await preview.locator('[data-overlay-initial-focus]:focus').waitFor()
  const activate = name => preview.getByRole('button', { name, exact: true }).press('Enter')
  await activate('title design')
  await page.evaluate(() => document.fonts.ready)
  for (const [layout, left] of [['hero', [80, 80]], ['editorial', [64, 64]], ['poster', [64, 32]]]) {
    await activate(layout)
    for (const [index, label] of ['headline', 'subtitle'].entries()) {
      const button = preview.getByRole('button', { name: new RegExp('^edit ' + label) })
      await button.focus()
      const x = await button.evaluate(el => {
        const range = document.createRange()
        range.selectNodeContents(el.firstChild)
        return range.getBoundingClientRect().left
      })
      console.log(layout, label, x)
      assert.ok(Math.abs(x - left[index]) < 1)
      for (const control of [button, preview.getByRole('textbox', { name: label })]) {
        assert.ok(await control.evaluate(el => el.matches(':focus-visible')))
        assert.ok(Math.abs((await control.boundingBox()).x - left[index]) < 1)
        const styles = await control.evaluate(el => {
          const css = getComputedStyle(el)
          return [css.textAlign, css.outlineColor, css.boxShadow]
        })
        assert.equal(styles[0], 'left')
        assert.equal(styles[1], 'rgb(255, 255, 255)')
        assert.match(styles[2], /rgb\(0, 0, 0\)/)
        await page.keyboard.press(control === button ? 'Enter' : 'Escape')
      }
      await preview.locator(`[aria-label^="edit ${label}"]:focus`).waitFor()
    }
  }
} finally {
  await browser.close()
}
