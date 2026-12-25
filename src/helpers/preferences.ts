// Preferences are optional. React state remains authoritative for this session.
export const preferences = {
  getItem(key: string) {
    try { return localStorage.getItem(key) } catch { return null }
  },
  setItem(key: string, value: string) {
    try { localStorage.setItem(key, value) } catch { /* session only */ }
  },
  removeItem(key: string) {
    try { localStorage.removeItem(key) } catch { /* storage unavailable */ }
  },
}
