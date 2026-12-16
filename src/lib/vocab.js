// Saved words live in localStorage first, so the app stays usable with no
// account and no network. When an account is configured every change is also
// mirrored up, and the merge on sign in decides which copy of a word is newer.

import { useEffect, useState } from 'react'
import { wordKey } from './wordkey.js'
import { mirrorVocab } from './cloud.js'

export { wordKey }

const KEY = 'gct.vocab.v1'
const listeners = new Set()

export function loadVocab() {
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function announce() {
  listeners.forEach((fn) => fn())
}

function persist(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // storage full or private mode: the list still works for this session
  }
  announce()
  mirrorVocab(list)
  return list
}

// a list that just came down from the cloud: store and announce, don't echo
export function setVocabLocal(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* nothing to do */
  }
  announce()
  return list
}

// a different account on this browser starts with its own list, not this one's
export function clearVocabLocal() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing to do */
  }
  announce()
}

export function subscribeVocab(fn) {  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function isSaved(entry) {
  const key = wordKey(entry)
  return loadVocab().some((v) => wordKey(v) === key)
}

export function addWord(entry) {
  const list = loadVocab()
  const key = wordKey(entry)
  const i = list.findIndex((v) => wordKey(v) === key)
  if (i >= 0) {
    const next = list.slice()
    next[i] = { ...next[i], ...entry, at: Date.now() }
    return persist(next)
  }
  return persist([{ ...entry, at: Date.now() }, ...list])
}

export function removeWord(entry) {
  const key = wordKey(entry)
  return persist(loadVocab().filter((v) => wordKey(v) !== key))
}

export function useVocab() {
  const [list, setList] = useState(loadVocab)
  useEffect(() => subscribeVocab(() => setList(loadVocab())), [])
  return list
}
