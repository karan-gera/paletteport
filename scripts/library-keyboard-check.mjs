// Run against an isolated local dev server with node scripts/library-keyboard-check.mjs <url>.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:5173')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    localStorage.setItem('color-palette:theme', 'light')
    localStorage.setItem('color-palette:first-visit-welcome', '1')
    localStorage.setItem('color-palette:collections', JSON.stringify([{ name: 'work', createdAt: '' }]))
    const group = { collection: 'work', tags: ['cool'] }
    localStorage.setItem('color-palette:saved', JSON.stringify([
      { ...group, id: 'a', name: 'first', colors: ['#123456'], savedAt: '' },
      { ...group, id: 'b', name: 'second', colors: ['#fff'], savedAt: '' },
      { id: 'c', name: 'third', colors: ['#abcdef'], savedAt: '' },
    ]))
  })
  await page.goto(base.href)
  await page.locator('#cvd-wrapper').waitFor()
  const list = page.getByRole('region', { name: 'saved palettes' })
  const press = key => page.keyboard.press(key)
  async function tabToList() {
    await press('o')
    await list.waitFor()
    for (let i = 0; i < 20; i++) {
      if (await list.evaluate(el => el === document.activeElement)) return
      await press('Tab')
    }
    assert.fail('saved palettes must be reachable by tab')
  }

  await tabToList()
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  // Computed outlines can still be clipped by overflow or obscured by scroll fades.
  assert.ok(await list.evaluate(el => {
    const style = getComputedStyle(el)
    return style.outlineWidth === '2px' && style.outlineOffset === '-2px' && style.outlineColor === style.color
  }), 'the focus outline should use two pixels of foreground inside the list')
  const screenshot = await list.screenshot({ animations: 'disabled', scale: 'css' })
  const visibleEdges = await page.evaluate(async png => {
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const { width, height } = bitmap
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0)
    const pixels = ctx.getImageData(0, 0, width, height).data
    const dark = (x, y) => pixels[4 * (y * width + x)] < 80
    const x = Math.floor(width / 4)
    const y = Math.floor(height / 2)
    // Fractional dialog placement can antialias the outermost pixel.
    return dark(1, y) && dark(width - 2, y) && dark(x, 1) && dark(x, height - 2)
  }, screenshot.toString('base64'))
  assert.ok(visibleEdges, 'the light-theme list needs visible focus on all four edges')

  const dialog = page.getByRole('dialog')
  const work = dialog.getByRole('button', { name: 'work', exact: true })
  const cool = dialog.getByRole('button', { name: /^cool/ })
  for (const filter of [work, cool]) {
    await filter.click()
    await press('ArrowDown')
    await list.getByText('selected second, 2 of 2').waitFor()
    await press('ArrowUp')
    await list.getByText('selected first, 1 of 2').waitFor()
    await press('Delete')
    await press('Backspace')
    assert.equal(await list.locator('[data-palette-item]').count(), 2)
    assert.ok(await filter.evaluate(el => el === document.activeElement))
  }
  await press('Enter')
  assert.equal(await cool.getAttribute('aria-pressed'), 'false')
  await list.focus()
  await press('ArrowDown')
  await list.getByText('selected second, 2 of 2').waitFor()
  await press('ArrowUp')
  await list.getByText('selected first, 1 of 2').waitFor()
  await press('ArrowDown')
  await press('Enter')
  await page.getByLabel('unlock color #ffffff', { exact: true }).waitFor()

  await tabToList()
  await press('ArrowDown')
  await press('Tab')
  const edit = list.getByRole('button', { name: 'edit first' })
  assert.ok(await edit.evaluate(el => el === document.activeElement))
  await press('Enter')
  await list.getByLabel('name for first').waitFor()
  await list.getByLabel('name for first').fill('unsaved')
  await dialog.getByLabel('search palettes').fill('second')
  await list.getByText('selected second, 1 of 1').waitFor()
  await list.focus()
  await press('Enter')
  await dialog.waitFor({ state: 'hidden' })

  await tabToList()
  await list.getByRole('button', { name: 'edit third' }).click()
  await work.click()
  await press('ArrowDown')
  await list.getByText('selected second, 2 of 2').waitFor()
  await list.focus()
  await press('Delete')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('color-palette:saved')).length === 2)
  assert.deepEqual(await page.evaluate(() =>
    JSON.parse(localStorage.getItem('color-palette:saved')).map(p => p.id)), ['a', 'c'])
  console.log('library keyboard navigation, loading, native button activation and deletion passed')
} finally {
  await browser.close()
}
