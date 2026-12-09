// Saved words live in localStorage next to the practice progress, so the
// whole app stays usable with no account and no network.

import { useEffect, useState } from 'react'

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

function persist(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // storage full or private mode: the list still works for this session
  }
  listeners.forEach((fn) => fn())
  return list
}

export function subscribeVocab(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function isSaved(word) {
  return loadVocab().some((v) => v.w === word)
}

export function addWord(entry) {
  const list = loadVocab()
  const i = list.findIndex((v) => v.w === entry.w)
  if (i >= 0) {
    const next = list.slice()
    next[i] = { ...next[i], ...entry }
    return persist(next)
  }
  return persist([{ ...entry, at: Date.now() }, ...list])
}

export function removeWord(word) {
  return persist(loadVocab().filter((v) => v.w !== word))
}

export function useVocab() {
  const [list, setList] = useState(loadVocab)
  useEffect(() => subscribeVocab(() => setList(loadVocab())), [])
  return list
}
