// The build injects assets and version. Wait for old tabs to close before cleanup.
const prefix = 'paletteport-shell-'
const cacheName = prefix + version
const scope = self.registration.scope
const shell = new URL('index.html', scope).href
const previewFonts = new Set(assets.filter(path => path.startsWith('fonts/preview/')).map(path => new URL(path, scope).href))
const urls = new Set(assets.map(path => new URL(path, scope).href))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([...urls].filter(url => !previewFonts.has(url)).map(url => new Request(url, { cache: 'no-cache' })))
  ))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = new URL(request.url)
  url.search = ''
  const navigation = request.mode === 'navigate' && !/\.[^/]+$/.test(url.pathname)
  if (!navigation && !urls.has(url.href)) return
  event.respondWith((async () => {
    try {
      const cache = await caches.open(cacheName)
      const response = await cache.match(navigation ? shell : url.href)
      if (response) return response
    } catch { /* cache storage may be blocked or evicted */ }
    if (!previewFonts.has(url.href)) return fetch(request)

    // Keep optional fonts in this build's cache only after the preview uses them.
    const response = await fetch(request, { cache: 'no-cache' })
    if (response.ok && response.status !== 206) {
      try {
        const cache = await caches.open(cacheName)
        await cache.put(url.href, response.clone())
      } catch { /* still render the font when storage is unavailable */ }
    }
    return response
  })())
})
