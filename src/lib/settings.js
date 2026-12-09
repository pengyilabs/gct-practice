const KEY = 'gct.settings'

const DEFAULTS = { pinyin: false, english: false, fontSize: 'large' }

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS }
  } catch {
    return { ...DEFAULTS }
  }
}

export function applyFontSize(value) {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.font = value === 'small' ? 'small' : 'large'
}

export function saveSettings(patch) {
  const next = { ...loadSettings(), ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage unavailable (private mode): keep the in-memory value only
  }
  if (patch.fontSize) applyFontSize(next.fontSize)
  return next
}
