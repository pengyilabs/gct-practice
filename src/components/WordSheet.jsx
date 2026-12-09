import { useEffect, useMemo, useState } from 'react'
import StrokeOrder from './StrokeOrder.jsx'
import { addWord, removeWord, useVocab } from '../lib/vocab.js'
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

export default function WordSheet({ word, onClose }) {
  const entries = word.entries || []
  const [pick, setPick] = useState(0)
  const [replays, setReplays] = useState({})
  const [armRemove, setArmRemove] = useState(false)
  const vocab = useVocab()

  const entry = entries[pick] || null
  const saved = useMemo(
    () => (entry ? vocab.some((v) => v.w === entry.w) : false),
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
    setArmRemove(false)
  }, [entry?.w])

  const save = () => {
    if (!entry) return
    if (saved) {
      removeWord(entry.w)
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
  }

  const chars = Array.from(entry?.w || word.text || '')

  // each character replays on its own, so you can sit on the one that is hard
  const bump = (i) => setReplays((r) => ({ ...r, [i]: (r[i] || 0) + 1 }))
  const replayAll = () =>
    setReplays((r) => {
      const next = {}
      chars.forEach((_, i) => {
        next[i] = (r[i] || 0) + 1
      })
      return next
    })

  return (
    <div className="sheet-overlay" role="dialog" aria-label="词语释义" onClick={onClose}>
      <div className="word-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" aria-hidden="true" />

        <div className="word-head">
          <div className="word-glyph" aria-hidden="true">
            {entry?.w || word.text}
          </div>
          <div className="word-head-copy">
            {entry ? (
              <>
                <p className="word-pinyin">{entry.py}</p>
                <div className="word-badges">
                  {posLabel(entry.pos) && (
                    <span className="word-badge">{posLabel(entry.pos)}</span>
                  )}
                  {entry.lvl > 0 && (
                    <span className="word-badge word-badge-lvl">{levelLabel(entry.lvl)}</span>
                  )}
                </div>
              </>
            ) : (
              <p className="word-pinyin">词典里没有收录这个词</p>
            )}
          </div>
          <button className="settings-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>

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

        {chars.length > 0 && chars.length <= 4 && (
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
                  <StrokeOrder char={c} size={56} replay={replays[i] || 0} />
                </button>
              ))}
            </div>
            <button type="button" className="word-replay" onClick={replayAll}>
              ↻ 全部重看
            </button>
          </div>
        )}

        {word.context && (
          <p className="word-ctx">{highlight(word.context, entry?.w || word.text)}</p>
        )}

        {word.source && <p className="word-source">{word.source}</p>}

        <div className="word-actions">
          <button type="button" className="intro-cancel" onClick={onClose}>
            关闭
          </button>
          <button
            type="button"
            className={`word-save ${saved ? 'is-saved' : ''} ${armRemove ? 'is-armed' : ''}`}
            onClick={saved && !armRemove ? () => setArmRemove(true) : save}
            disabled={!entry}
          >
            {!saved
              ? '加入生词本'
              : armRemove
                ? '再次点击确认移除'
                : '已加入生词本 · 点击移除'}
          </button>
        </div>
      </div>
    </div>
  )
}
