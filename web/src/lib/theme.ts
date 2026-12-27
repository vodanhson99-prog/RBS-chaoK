export type Theme = 'tet' | 'lab'
const key = 'rbs:booth-theme'

export function initTheme() {
  let theme: Theme = 'tet'
  try { if (localStorage.getItem(key) === 'lab') theme = 'lab' } catch { /* Private kiosk storage */ }
  document.documentElement.dataset.theme = theme
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try { localStorage.setItem(key, theme) } catch { /* Keep theme for this visit */ }
}
