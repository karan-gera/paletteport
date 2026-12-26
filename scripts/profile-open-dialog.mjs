// Run against Vite dev with node scripts/profile-open-dialog.mjs <local url>.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:5173')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname))
const browser = await chromium.launch()
try {
  for (const size of [100, 500]) {
    const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 1200 } })
    const page = await context.newPage()
    await page.addInitScript(n => {
      localStorage.setItem('color-palette:first-visit-welcome', '1')
      localStorage.setItem('color-palette:saved', JSON.stringify(Array.from({ length: n }, (_, i) => ({
        id: String(i), name: 'sample ' + i, colors: ['#abcdef', '#123456'],
        tags: ['tag' + (i % 10)], savedAt: '2024-01-01T00:00:00Z',
      }))))
      window.counts = { filters: 0, tagReads: 0, tagSorts: 0, dates: 0 }
      const format = Date.prototype.toLocaleString
      Date.prototype.toLocaleString = function (...args) {
        if (+this === Date.UTC(2024, 0, 1)) window.counts.dates++
        return format.apply(this, args)
      }
    }, size)
    await page.route(/\/src\/helpers\/(paletteCollections|storage)\.ts(\?|$)/, async route => {
      const response = await route.fetch()
      const body = (await response.text())
        .replace('function getAllTags() {', 'function getAllTags() { window.counts.tagReads++;')
        .replace('const matching = palettes.filter', 'window.counts.filters++; const matching = palettes.filter')
        .replace(/(\[\.\.\.new Set\([^\n]+?\)\]\.sort\(\))/g, '(window.counts.tagSorts++, $1)')
      await route.fulfill({ response, body })
    })
    await page.goto(base.href)
    await page.locator('#cvd-wrapper').waitFor()
    await page.keyboard.press('o')
    const list = page.getByRole('region', { name: 'saved palettes' })
    await list.focus()
    await page.waitForFunction(() => document.querySelector("[data-palette-item]")?.parentElement.nextElementSibling.classList.contains("opacity-100"))
    const sample = async () => page.evaluate(async () => {
      await new Promise(resolve => setTimeout(resolve, 150))
      const result = { ...window.counts }
      for (const key in window.counts) window.counts[key] = 0
      return result
    })
    const initial = await sample()
    assert.ok(initial.filters && initial.tagSorts && initial.dates >= size)
    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) await page.keyboard.press(key)
    await list.getByText(`selected sample 1, 2 of ${size}`).waitFor()
    const navigation = await sample()
    await list.getByLabel('edit sample 1', { exact: true }).click()
    const input = list.getByLabel('name for sample 1', { exact: true })
    assert.ok(await input.evaluate(el => el === document.activeElement))
    await sample()
    await page.keyboard.type('abc')
    assert.ok((await input.inputValue()).endsWith('abc'))
    const editing = await sample()
    console.log({ size, navigation, editing })
    for (const counts of [navigation, editing]) {
      assert.ok(counts.tagReads > 0, 'suggestions must still read storage on rerender')
      assert.equal(counts.tagSorts, counts.filters + counts.tagReads)
    }
    if (size === 100) {
      // Change storage independently while the editor remains mounted.
      const other = await context.newPage()
      await other.route(base.href, route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }))
      await other.goto(base.href)
      await other.evaluate(() => {
        const key = 'color-palette:saved'
        const palettes = JSON.parse(localStorage.getItem(key))
        palettes[0].tags.push('external')
        localStorage.setItem(key, JSON.stringify(palettes))
      })
      await other.close()
      await input.fill('renamed')
      const tags = list.getByRole('group', { name: 'tags for sample 1', exact: true })
      await tags.getByRole('textbox').fill('ext')
      await tags.getByRole('button', { name: 'external', exact: true }).waitFor({ timeout: 5000 })


      const search = page.getByLabel('search palettes', { exact: true })
      await search.fill('sample 99')
      await list.getByText('selected sample 99, 1 of 1').waitFor()
      await search.fill('')
      await list.getByLabel('edit sample 1', { exact: true }).waitFor()
      assert.equal(await input.count(), 0, 'filtered-out drafts must stay cancelled')
      await list.focus()
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown')
      await list.getByText('selected sample 6, 7 of 100').waitFor()
      assert.ok(await list.evaluate(el => el.scrollTop > 0 && el === document.activeElement))
    }
    await context.close()
  }
} finally {
  await browser.close()
}
