import { mirrorSettings } from './cloud.js'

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
  const next = { ...loadSettings(), ...patch, at: Date.now() }
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // storage unavailable (private mode): keep the in-memory value only
  }
  if (patch.fontSize) applyFontSize(next.fontSize)
  mirrorSettings(next)
  return next
}

// a different account signing in on this browser starts from the defaults
export function clearSettingsLocal() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing to do */
  }
  applyFontSize('large')
}

// a copy that came down from the cloud: store and apply, don't echo
export function setSettingsLocal(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    /* nothing to do */
  }
  applyFontSize(value.fontSize)
}
