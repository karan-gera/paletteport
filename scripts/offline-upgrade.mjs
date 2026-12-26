import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { createServer } from 'node:http'

// Simulate three releases without rebuilding or changing dist. Keep the probe
// outside the app scope so it can observe activation after the last tab closes.
export async function checkOfflineUpgrade(browser) {
  const source = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')
  let missingRequested = false
  let version = 'first'
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.url === '/app/sw.js') {
      const assets = ['index.html', version + '.js']
      res.setHeader('Content-Type', 'text/javascript')
      return res.end(`const version = '${version}'\nconst assets = ${JSON.stringify(assets)}\n${source}`)
    }
    if (req.url === '/probe' || req.url === '/app/index.html') {
      res.setHeader('Content-Type', 'text/html')
      return res.end(version)
    }
    if (version !== 'broken' && req.url === '/app/' + version + '.js') {
      return res.end(version)
    }
    if (req.url === '/app/broken.js') missingRequested = true
    res.writeHead(404).end()
  })
  const context = await browser.newContext()
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port
    const probe = await context.newPage()
    async function waitForWorker(predicate, arg) {
      const deadline = Date.now() + 15000
      while (!await probe.evaluate(predicate, arg)) {
        assert.ok(Date.now() < deadline, 'worker transition timed out for ' + version)
        await delay(50)
      }
    }
    await probe.goto(base + '/probe')
    await probe.evaluate(async () => {
      await caches.open('unrelated')
      await navigator.serviceWorker.register('/app/sw.js')
    })
    await waitForWorker(async () =>
      (await navigator.serviceWorker.getRegistration('/app/'))?.active?.state === 'activated')
    const tab = await context.newPage()
    await tab.goto(base + '/app/')
    const checkShell = async (page, expected) => {
      await context.setOffline(true)
      try {
        const response = await page.goto(base + '/app/?shared=1')
        assert.ok(response.fromServiceWorker())
        assert.equal(await response.text(), expected)
        assert.equal(await page.evaluate(url => fetch(url).then(r => r.text()), expected + '.js'), expected)
      } finally {
        await context.setOffline(false)
      }
    }
    await checkShell(tab, 'first')
    for (version of ['broken', 'second']) {
      await probe.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration('/app/')
        await registration.update()
      })
      await waitForWorker(async broken => {
        const reg = await navigator.serviceWorker.getRegistration('/app/')
        return broken ? !reg.installing && !reg.waiting : reg.waiting?.state === 'installed'
      }, version === 'broken')
      if (version === 'broken') assert.ok(missingRequested)
      await checkShell(tab, 'first')
    }
    await tab.close()
    await waitForWorker(async () => {
      const reg = await navigator.serviceWorker.getRegistration('/app/')
      return !reg.waiting && reg.active?.state === 'activated' && !(await caches.has('paletteport-shell-first'))
    })
    assert.deepEqual((await probe.evaluate(() => caches.keys())).sort(), ['paletteport-shell-second', 'unrelated'])
    const next = await context.newPage()
    await checkShell(next, 'second')
    console.log('failed install, waiting upgrade, old cache cleanup and offline activation passed')
  } finally {
    await context.close()
    server.close()
  }
}
