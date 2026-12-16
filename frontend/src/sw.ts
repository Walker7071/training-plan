/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'

declare const self: ServiceWorkerGlobalScope

// powłoka aplikacji (JS/CSS/fonty/ikony) – wersjonowana przez build
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// nawigacje SPA: offline zawsze dostają index.html (poza API i plikami)
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//, /^\/actuator\//] }))

// Dane do odczytu offline (plan na siłowni bez zasięgu): najpierw sieć (3 s), a gdy jej brak – ostatnia odpowiedź.
// Pamięć podręczna jest czyszczona przy wylogowaniu (AuthContext), bo zawiera dane prywatne.
const READABLE = /^\/api\/(muscles|exercises|plans|workouts|templates|stats|measurements|relations)(\/|\?|$)/
registerRoute(
  ({ url, request }) => request.method === 'GET' && url.origin === self.location.origin && READABLE.test(url.pathname + url.search),
  new NetworkFirst({
    cacheName: 'tp-api',
    networkTimeoutSeconds: 3,
    plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 150, maxAgeSeconds: 60 * 60 * 24 * 7 })],
  }),
)

// zdjęcia ćwiczeń (nazwy zawierają UUID, więc są niezmienne)
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/public/files/'),
  new StaleWhileRevalidate({
    cacheName: 'tp-images',
    plugins: [new CacheableResponsePlugin({ statuses: [200] }), new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 })],
  }),
)

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting()
})

// ───────────── Web Push ─────────────
self.addEventListener('push', (event) => {
  let data: { title?: string; body?: string; url?: string } = {}
  try {
    data = event.data?.json() ?? {}
  } catch {
    data = { body: event.data?.text() }
  }
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'Training Plan', {
      body: data.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: data.url ?? '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data as { url?: string } | undefined)?.url ?? '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if ('focus' in c) {
          void c.navigate(target)
          return c.focus()
        }
      }
      return self.clients.openWindow(target)
    }),
  )
})
