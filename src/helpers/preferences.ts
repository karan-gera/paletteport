// React owns session state. Notify after render even if the first read failed
// before the app subscribed, or a state updater encountered a quota error.
const failures = new EventTarget()
let failed = false
export function reportStorageFailure() {
  if (failed) return
  failed = true
  queueMicrotask(() => failures.dispatchEvent(new Event('change')))
}

export function subscribeStorageFailure(listener: () => void) {
  failures.addEventListener('change', listener)
  return () => failures.removeEventListener('change', listener)
}

export const hasStorageFailure = () => failed

export const preferences = {
  getItem(key: string) {
    try { return localStorage.getItem(key) } catch { reportStorageFailure(); return null }
  },
  setItem(key: string, value: string) {
    try { localStorage.setItem(key, value) } catch { reportStorageFailure() }
  },
  removeItem(key: string) {
    try { localStorage.removeItem(key) } catch { reportStorageFailure() }
  },
}
