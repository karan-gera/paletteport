// Run against an isolated local dev server with node scripts/library-keyboard-check.mjs <url>.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:5173')
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    localStorage.setItem('color-palette:first-visit-welcome', '1')
    localStorage.setItem('color-palette:saved', JSON.stringify([
      { id: 'a', name: 'first', colors: ['#123456'], savedAt: '' },
      { id: 'b', name: 'second', colors: ['#fff'], savedAt: '' },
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
  await list.getByRole('button', { name: 'cancel' }).click()
  await list.focus()
  await press('Delete')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('color-palette:saved')).length === 1)
  assert.deepEqual(await page.evaluate(() =>
    JSON.parse(localStorage.getItem('color-palette:saved')).map(p => p.id)), ['a'])
  console.log('library keyboard navigation, loading, native button activation and deletion passed')
} finally {
  await browser.close()
}
