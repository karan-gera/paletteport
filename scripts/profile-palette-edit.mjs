// Run with node scripts/profile-palette-edit.mjs <local Vite dev URL>.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:5173')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname))
const browser = await chromium.launch()
try {
  for (const size of [5, 10]) {
    const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 } })
    page.setDefaultTimeout(5000)
    await page.addInitScript(() => {
      localStorage.setItem('color-palette:first-visit-welcome', '1')
      window.renders = []
    })
    await page.route(/\/src\/components\/PaletteItem\.tsx(\?|$)/, async route => {
      const response = await route.fetch()
      const body = (await response.text()).replace('const match = names?',
        'if (names) window.renders.push(color); const match = names?')
      await route.fulfill({ response, body })
    })
    const colors = Array.from({ length: size }, (_, i) => '12345' + i)
    base.searchParams.set('colors', colors.join('-'))
    await page.goto(base.href)
    await page.getByLabel('edit color #123450').waitFor({ state: 'attached' })
    await page.mouse.move(2, 2)
    await page.waitForFunction(n => new Set(window.renders).size === n, size)
    const sample = async () => {
      await page.waitForTimeout(200)
      const renders = await page.evaluate(() => window.renders.splice(0))
      const siblings = renders.filter(hex => colors.slice(1).includes(hex.slice(1)))
      return { edited: renders.length - siblings.length, siblings: siblings.length }
    }
    await sample()
    await page.keyboard.press('Shift+Alt+Digit1')
    await page.waitForFunction(() => document.activeElement.selectionEnd === 6 && document.activeElement.selectionStart === 0)
    const open = await sample()
    await page.keyboard.type('abcdef')
    assert.equal(await page.getByLabel('hex value for #123450').inputValue(), 'abcdef')
    const typing = await sample()
    await page.keyboard.press('Enter')
    await page.getByLabel('edit color #abcdef').waitFor({ state: 'attached' })
    const save = await sample()
    assert.ok(open.edited && typing.edited && save.edited)
    assert.equal(typing.siblings, 0)
    console.log({ size, open, typing, save })

    // A second edit must use the updated palette and preserve the first lock.
    await page.keyboard.press('Shift+Alt+Digit2')
    await page.waitForFunction(() => document.activeElement.value === '123451' && document.activeElement.selectionEnd === 6)
    await page.keyboard.type('fedcba')
    await page.keyboard.press('Enter')
    await page.getByLabel('edit color #fedcba').waitFor({ state: 'attached' })
    await page.getByLabel('unlock color #abcdef').waitFor({ state: 'attached' })
    await page.close()
  }
} finally {
  await browser.close()
}
