import { useEffect, useMemo, useState } from 'react'
import StrokeOrder from './StrokeOrder.jsx'
import { addWord, removeWord, useVocab, wordKey } from '../lib/vocab.js'
import { levelLabel, posLabel } from '../lib/dict.js'

function highlight(sentence, word) {
  const i = sentence.indexOf(word)
  if (i < 0) return sentence
  return (
    <>
      {sentence.slice(0, i)}
      <mark>{word}</mark>
      {sentence.slice(i + word.length)}
    </>
  )
}

export default function WordSheet({ word, onClose, onSaved }) {
  const entries = word.entries || []
  const [pick, setPick] = useState(0)
  const [replays, setReplays] = useState({})
  const vocab = useVocab()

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

  // a different reading means different characters: start the drawings fresh
  useEffect(() => {
    setReplays({})
  }, [entry?.w])

  const save = () => {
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

  const chars = Array.from(entry?.w || word.text || '')

  const showStrokes = chars.length > 0 && chars.length <= 4
  const boxSize = chars.length <= 2 ? 96 : chars.length === 3 ? 78 : 68

  const bump = (i) => setReplays((r) => ({ ...r, [i]: (r[i] || 0) + 1 }))
  const replayAll = () =>
    setReplays((r) => {
      const next = {}
      chars.forEach((_, i) => {
        next[i] = (r[i] || 0) + 1
      })
      return next
    })

  const pos = entry ? posLabel(entry.pos) : ''
  const level = entry && entry.lvl > 0 ? levelLabel(entry.lvl) : ''

  return (
    <div className="sheet-overlay" role="dialog" aria-label="词语释义" onClick={onClose}>
      <div className="word-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <button className="settings-close word-close" onClick={onClose} aria-label="关闭">
          ×
        </button>

        {(level || pos) && (
          <p className="word-topline">
            {level}
            {level && pos ? ' · ' : ''}
            {pos}
          </p>
        )}

        {showStrokes && (
          <div className="word-strokes">
            <div className="word-strokes-row">
              {chars.map((c, i) => (
                <button
                  key={c + i}
                  type="button"
                  className="stroke-btn"
                  onClick={() => bump(i)}
                  aria-label={`重看「${c}」的笔顺`}
                >
                  <StrokeOrder char={c} size={boxSize} replay={replays[i] || 0} />
                </button>
              ))}
            </div>
            <button type="button" className="word-replay" onClick={replayAll}>
              ↻ 全部重看
            </button>
          </div>
        )}

        <p className="word-pinyin">{entry ? entry.py : '词典里没有收录这个词'}</p>

        {entries.length > 1 && (
          <div className="word-readings" role="tablist" aria-label="读音">
            {entries.map((e, i) => (
              <button
                key={e.py + i}
                role="tab"
                aria-selected={i === pick}
                className={`word-reading ${i === pick ? 'is-active' : ''}`}
                onClick={() => setPick(i)}
              >
                {e.py}
              </button>
            ))}
          </div>
        )}

        {entry && <p className="word-gloss">{entry.gloss}</p>}

        {word.context && (
          <p className="word-ctx">{highlight(word.context, entry?.w || word.text)}</p>
        )}

        <div className="word-actions">
          <button
            type="button"
            className={`word-save ${saved ? 'is-saved' : ''}`}
            onClick={save}
            disabled={!entry}
          >
            {saved ? '已加入生词本 · 点击移除' : '加入生词本'}
          </button>
        </div>
      </div>
    </div>
  )
}
