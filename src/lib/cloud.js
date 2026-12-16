import { wordKey } from './wordkey.js'
import { getClient } from './supabase.js'

// Local first. The screens read and write localStorage synchronously and never
// wait for the network; this module only mirrors those writes up, and reads the
// copy back on sign in. Every call is a no-op when no project is configured, so
// the app still runs with no account at all.

async function ready() {
  const c = getClient()
  if (!c) return null
  const { data } = await c.auth.getSession()
  return data?.session ? c : null
}

export async function pushProgress(packId, row) {
  const c = await ready()
  if (!c) return false
  const { error } = await c.from('progress').upsert(
    {
      pack_id: packId,
      data: row,
      updated_at: new Date(row.at || Date.now()).toISOString(),
    },
    { onConflict: 'user_id,pack_id' }
  )
  return !error
}

export async function pushVocab(list) {
  const c = await ready()
  if (!c) return false
  const rows = list.map((v) => ({
    word_key: wordKey(v),
    w: v.w,
    py: v.py || '',
    pos: v.pos || '',
    gloss: v.gloss || '',
    lvl: v.lvl || 0,
    ctx: v.ctx || '',
    source: v.source || '',
    saved_at: v.at || Date.now(),
  }))
  if (rows.length) {
    const { error } = await c
      .from('vocab')
      .upsert(rows, { onConflict: 'user_id,word_key' })
    if (error) return false
  }
  // a removal is a row that is no longer in the list
  const { data: have } = await c.from('vocab').select('id,word_key')
  const keep = new Set(rows.map((r) => r.word_key))
  const kill = (have || []).filter((r) => !keep.has(r.word_key)).map((r) => r.id)
  if (kill.length) await c.from('vocab').delete().in('id', kill)
  return true
}

export async function pushSettings(data) {
  const c = await ready()
  if (!c) return false
  const { error } = await c.from('settings').upsert(
    { data, updated_at: new Date(data.at || Date.now()).toISOString() },
    { onConflict: 'user_id' }
  )
  return !error
}

export async function deleteProgress(packId) {
  const c = await ready()
  if (!c) return false
  const { error } = await c.from('progress').delete().eq('pack_id', packId)
  return !error
}

// a queued write for a paper that was just reset would bring it back
export function forgetPendingProgress(packId) {
  pendingProgress.delete(packId)
}

export async function fetchCloud() {
  const c = await ready()
  if (!c) return null
  const [p, v, s] = await Promise.all([
    c.from('progress').select('pack_id,data,updated_at'),
    c.from('vocab').select('*'),
    c.from('settings').select('data,updated_at'),
  ])
  // rows written before the timestamp existed carry none of their own, so the
  // server's own clock stands in — otherwise they could never be compared
  const at = (data, updated) => Number(data?.at) || Date.parse(updated) || 0
  const settingsRow = s.data && s.data[0]
  return {
    progress: (p.data || []).map((r) => ({
      pack_id: r.pack_id,
      data: { ...(r.data || {}), at: at(r.data, r.updated_at) },
    })),
    vocab: v.data || [],
    settings: settingsRow
      ? { ...(settingsRow.data || {}), at: at(settingsRow.data, settingsRow.updated_at) }
      : null,
  }
}

// ---- debounced mirrors: a burst of taps becomes one request ----

let progressTimer = 0
const pendingProgress = new Map()

async function flushProgress() {
  if (!pendingProgress.size) return
  const batch = new Map(pendingProgress)
  pendingProgress.clear()
  for (const [packId, row] of batch) {
    const ok = await pushProgress(packId, row)
    // keep the write so the next save, or coming back online, carries it up
    if (!ok) pendingProgress.set(packId, row)
  }
}

export function mirrorProgress(packId, row) {
  if (!getClient()) return
  pendingProgress.set(packId, row)
  clearTimeout(progressTimer)
  progressTimer = setTimeout(flushProgress, 700)
}

let vocabTimer = 0
let pendingVocab = null

async function flushVocab() {
  if (!pendingVocab) return
  const list = pendingVocab
  pendingVocab = null
  const ok = await pushVocab(list)
  if (!ok && !pendingVocab) pendingVocab = list
}

export function mirrorVocab(list) {
  if (!getClient()) return
  pendingVocab = list
  clearTimeout(vocabTimer)
  vocabTimer = setTimeout(flushVocab, 900)
}

let settingsTimer = 0
let pendingSettings = null

export function mirrorSettings(data) {
  if (!getClient()) return
  pendingSettings = data
  clearTimeout(settingsTimer)
  settingsTimer = setTimeout(() => {
    const value = pendingSettings
    pendingSettings = null
    if (value) pushSettings(value)
  }, 700)
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushProgress()
    flushVocab()
  })
}
