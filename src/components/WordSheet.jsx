import { useEffect, useMemo, useState } from 'react'
import { addWord, removeWord, useVocab, wordKey } from '../lib/vocab.js'
import { WordBody } from './VocabDetail.jsx'
import { usePractice } from './WordLookup.jsx'

// The sheet for a word tapped in a passage. Only the chrome is its own — handle,
// close, the add/remove action — the body is the same component the 生词本 page
// and the drawer use.
export default function WordSheet({ word, onClose, onSaved }) {
  const entries = word.entries || []
  const [pick, setPick] = useState(0)
  const vocab = useVocab()
  const openPractice = usePractice()

  const entry = entries[pick] || null
  const saved = useMemo(
    () => (entry ? vocab.some((v) => wordKey(v) === wordKey(entry)) : false),
    [vocab, entry]
  )

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    if (pick >= entries.length) setPick(0)
  }, [entries.length, pick])

  const toggle = () => {
    if (!entry) return
    if (saved) {
      removeWord(entry)
      return
    }
    addWord({
      w: entry.w,
      py: entry.py,
      pos: entry.pos,
      gloss: entry.gloss,
      lvl: entry.lvl,
      ctx: word.context || '',
      source: word.source || '',
    })
    onSaved?.(entry)
  }

  return (
    <div className="sheet-overlay" role="dialog" aria-label="词语释义" onClick={onClose}>
      <div className="word-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <button className="settings-close word-close" onClick={onClose} aria-label="关闭">
          ×
        </button>

        <WordBody
          w={entry?.w || word.text}
          py={entry ? entry.py : '词典里没有收录这个词'}
          pos={entry?.pos}
          lvl={entry?.lvl}
          gloss={entry?.gloss}
          ctx={word.context}
          entries={entries}
          pick={pick}
          onPick={setPick}
          onPractice={openPractice}
        >
          <div className="word-actions">
            <button
              type="button"
              className={`word-save ${saved ? 'is-saved' : ''}`}
              onClick={toggle}
              disabled={!entry}
            >
              {saved ? '已加入生词本 · 点击移除' : '加入生词本'}
            </button>
          </div>
        </WordBody>
      </div>
    </div>
  )
}
