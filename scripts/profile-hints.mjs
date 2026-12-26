import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch()
try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ reducedMotion, serviceWorkers: 'block' })
    const session = await page.context().newCDPSession(page)
    await session.send('Performance.enable')
    const layouts = async () => (await session.send('Performance.getMetrics')).metrics
      .find(m => m.name === 'LayoutCount').value
    await page.addInitScript(() => localStorage.setItem('color-palette:first-visit-welcome', '1'))
    await page.goto(server.resolvedUrls.local[0] + '?colors=123456-abcdef-cc3344-567890-334455')
    await page.locator('[data-palette-color-id]').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(800)
    const fade = page.locator('.theme-background-surface')
    const duration = await fade.evaluate(el => getComputedStyle(el).transitionDuration)
    assert.equal(parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000) > 1, reducedMotion === 'no-preference')
    for (let i = 0; i < 6; i++) {
      const before = await layouts()
      await page.evaluate(() => {
        window.sample = new Promise(resolve => {
          window.addEventListener('keydown', () => {
            const start = performance.now()
            const times = [start]
            requestAnimationFrame(function frame() {
              times.push(performance.now())
              if (times.at(-1) - start < 450) return requestAnimationFrame(frame)
              const gaps = times.slice(1).map((t, j) => t - times[j])
              resolve({ firstFrameMs: Math.round(gaps[0]), maxGapMs: Math.round(Math.max(...gaps)) })
            })
          }, { once: true })
        })
      })
      await page.keyboard.press('/')
      const sample = await page.evaluate(() => window.sample)
      const open = i % 2 === 0
      assert.equal(await page.getByRole('button', { name: /hide.*\// }).count(), Number(open))
      assert.equal(Math.round((await fade.boundingBox()).height), open ? 340 : 224)
      console.log(reducedMotion, open ? 'open' : 'close', { ...sample, layouts: await layouts() - before })
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
