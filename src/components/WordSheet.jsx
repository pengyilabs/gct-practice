import { useEffect, useMemo, useState } from 'react'
import StrokeOrder from './StrokeOrder.jsx'
import StrokePractice from './StrokePractice.jsx'
import { PenIcon } from './Icons.jsx'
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
  const [practice, setPractice] = useState(false)
  const vocab = useVocab()

  const entry = entries[pick] || null
  const saved = useMemo(
    () => (entry ? vocab.some((v) => wordKey(v) === wordKey(entry)) : false),
    [vocab, entry]
  )

  useEffect(() => {
    const onKey = (e) => {
      // the practice pad owns Escape while it is open
      if (practice) return
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, practice])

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

  // the stroke grids are the biggest thing on the sheet, so they get the room
  const showStrokes = chars.length > 0 && chars.length <= 4
  const boxSize = chars.length <= 2 ? 96 : chars.length === 3 ? 78 : 68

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

        <button
          className="settings-close word-close"
          onClick={onClose}
          aria-label="关闭"
        >
          ×
        </button>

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
            <div className="word-tools">
              <button type="button" className="word-replay" onClick={replayAll}>
                ↻ 全部重看
              </button>
              <button
                type="button"
                className="word-practice"
                onClick={() => setPractice(true)}
              >
                <PenIcon size={13} />
                练习书写
              </button>
            </div>
          </div>
        )}

        <div className="word-head">
          <div
            className={`word-glyph ${showStrokes ? 'is-compact' : ''}`}
            aria-hidden="true"
          >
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
            className={`word-save ${saved ? 'is-saved' : ''}`}
            onClick={save}
            disabled={!entry}
          >
            {saved ? '已加入生词本 · 点击移除' : '加入生词本'}
          </button>
        </div>
      </div>

      {practice && (
        <StrokePractice
          chars={chars}
          word={entry?.w || word.text || ''}
          pinyin={entry?.py || ''}
          onClose={() => setPractice(false)}
        />
      )}
    </div>
  )
}
