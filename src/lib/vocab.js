// Saved words live in localStorage next to the practice progress, so the
// whole app stays usable with no account and no network.

import { useEffect, useState } from 'react'

const KEY = 'gct.vocab.v1'
const listeners = new Set()

// the same characters can be two different words (干 gān / 干 gàn), or one
// reading with two senses, so a word is identified by reading and meaning
export function wordKey(entry) {
  return `${entry.w}\u0001${entry.py || ''}\u0001${entry.gloss || ''}`
}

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
    next[i] = { ...next[i], ...entry }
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
