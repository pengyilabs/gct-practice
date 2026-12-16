import {
  loadProgress,
  setProgressLocal,
  localPackIds,
  clearProgressLocal,
} from './storage.js'
import { loadVocab, setVocabLocal, clearVocabLocal } from './vocab.js'
import { loadSettings, setSettingsLocal, clearSettingsLocal } from './settings.js'
import { fetchCloud, pushProgress, pushVocab, pushSettings } from './cloud.js'
import { wordKey } from './wordkey.js'

const OWNER_KEY = 'gct.owner'

// A browser's cache belongs to whoever filled it. If another account used this
// device, its rows must not be uploaded into the account signing in now — that
// is how one person's vocabulary would otherwise appear in someone else's.
function claimBrowser(uid) {
  let owner = null
  try {
    owner = localStorage.getItem(OWNER_KEY)
  } catch {
    /* nothing to do */
  }
  if (owner && uid && owner !== uid) {
    clearProgressLocal()
    clearVocabLocal()
    clearSettingsLocal()
  }
  try {
    if (uid) localStorage.setItem(OWNER_KEY, uid)
  } catch {
    /* nothing to do */
  }
}

// Runs once per sign in. The account is the shared copy: a paper it already
// holds replaces whatever this device had, and a paper it has never seen is
// uploaded. Words merge by identity, so nothing is lost on either side.
export async function syncOnSignIn(uid) {
  claimBrowser(uid)
  const cloud = await fetchCloud()
  if (!cloud) return

  const cloudPacks = new Map(cloud.progress.map((r) => [r.pack_id, r.data]))
  for (const [packId, data] of cloudPacks) {
    const local = loadProgress(packId)
    // rows saved before this build carried no time of their own; fetchCloud
    // gives the cloud copy the server's, so an untimed local row loses there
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

  const settings = loadSettings()
  if (cloud.settings && (cloud.settings.at || 0) > (settings.at || 0)) {
    setSettingsLocal({ ...cloud.settings })
  } else {
    pushSettings(settings)
  }
}
