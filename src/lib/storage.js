import { mirrorProgress, deleteProgress, forgetPendingProgress } from './cloud.js'

const PREFIX = 'gct:progress:'

export function loadProgress(packId) {
  try {
    const raw = localStorage.getItem(PREFIX + packId)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveProgress(packId, data) {
  // the timestamp is what lets a copy from another device lose or win honestly
  const row = { ...data, at: Date.now() }
  try {
    localStorage.setItem(PREFIX + packId, JSON.stringify(row))
  } catch {
    /* storage full or unavailable — practice still works in-memory */
  }
  mirrorProgress(packId, row)
}

// starting a paper over has to reach the account too, or the next merge would
// hand the old answers straight back
export function resetProgress(packId) {
  forgetPendingProgress(packId)
  try {
    localStorage.removeItem(PREFIX + packId)
  } catch {
    /* nothing to do */
  }
  deleteProgress(packId)
}

// used when merging the cloud copy down: writing a row that just came from the
// cloud must not be sent straight back up
export function setProgressLocal(packId, data) {
  try {
    localStorage.setItem(PREFIX + packId, JSON.stringify(data))
  } catch {
    /* nothing to do */
  }
}

// signing in as a different account must not carry this browser's rows over
export function clearProgressLocal() {
  try {
    const keys = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) keys.push(key)
    }
    keys.forEach((key) => localStorage.removeItem(key))
  } catch {
    /* nothing to do */
  }
}

export function localPackIds() {
  const ids = []
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) ids.push(key.slice(PREFIX.length))
    }
  } catch {
    /* nothing to do */
  }
  return ids
}

export function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) sec = 0
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
