import { loadProgress, setProgressLocal, localPackIds } from './storage.js'
import { loadVocab, setVocabLocal } from './vocab.js'
import { loadSettings, setSettingsLocal } from './settings.js'
import { fetchCloud, pushProgress, pushVocab, pushSettings } from './cloud.js'
import { wordKey } from './wordkey.js'

// Runs once per sign in. Every row carries the time it was written, so the
// newer copy wins per paper, per word and for the settings — no prompts, no
// conflicts to resolve by hand, and nothing is thrown away on either side.
export async function syncOnSignIn() {
  const cloud = await fetchCloud()
  if (!cloud) return

  const cloudPacks = new Map(cloud.progress.map((r) => [r.pack_id, r.data]))
  for (const [packId, data] of cloudPacks) {
    const local = loadProgress(packId)
    if (!local || (data?.at || 0) > (local.at || 0)) {
      setProgressLocal(packId, data || {})
    } else if ((local.at || 0) > (data?.at || 0)) {
      pushProgress(packId, local)
    }
  }
  for (const packId of localPackIds()) {
    if (cloudPacks.has(packId)) continue
    const local = loadProgress(packId)
    if (local) pushProgress(packId, local)
  }

  const merged = new Map()
  for (const row of cloud.vocab) {
    merged.set(row.word_key, {
      w: row.w,
      py: row.py,
      pos: row.pos,
      gloss: row.gloss,
      lvl: row.lvl,
      ctx: row.ctx,
      source: row.source,
      at: row.saved_at,
    })
  }
  for (const word of loadVocab()) {
    const key = wordKey(word)
    const other = merged.get(key)
    if (!other || (word.at || 0) >= (other.at || 0)) merged.set(key, word)
  }
  const list = [...merged.values()].sort((a, b) => (b.at || 0) - (a.at || 0))
  setVocabLocal(list)
  pushVocab(list)

  const local = loadSettings()
  if (cloud.settings && (cloud.settings.at || 0) > (local.at || 0)) {
    setSettingsLocal({ ...cloud.settings })
  } else {
    pushSettings(local)
  }
}
