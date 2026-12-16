/** Rejestruje service workera (tylko w buildzie produkcyjnym). Aktualizacja jest stosowana po odświeżeniu karty. */
export function registerPwa() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        // nowa wersja: aktywuj od razu, gdy użytkownik nie ma otwartej żadnej innej karty z aplikacją
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) worker.postMessage({ type: 'SKIP_WAITING' })
          })
        })
      })
      .catch(() => undefined)
  })
}
