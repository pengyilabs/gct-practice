import { useMemo, useState } from 'react'
import StrokeOrder from './StrokeOrder.jsx'
import { PenIcon } from './Icons.jsx'
import { removeWord } from '../lib/vocab.js'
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

// One saved word, in the same order as the sheet: the strokes are the reason
// you opened it, so they come first and big, then what the word means and the
// sentence it came from. Reads the same in the 生词本 page and in the drawer.
export default function VocabDetail({ item, onBack, onPractice, inline = false }) {
  const [replays, setReplays] = useState({})
  const [ask, setAsk] = useState(false)

  const chars = useMemo(() => Array.from(item.w || ''), [item.w])
  const showStrokes = chars.length > 0 && chars.length <= 4
  const boxSize = chars.length <= 2 ? 96 : chars.length === 3 ? 80 : 70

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
    <div
      className={`vocab-detail ${inline ? 'is-inline' : ''} ${
        showStrokes ? 'has-strokes' : ''
      }`}
    >
      <button type="button" className="vocab-back" onClick={onBack}>
        ‹ 全部生词
      </button>

      {showStrokes && (
        <div className="vocab-strokes">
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
          <div className="vocab-stroke-tools">
            <button type="button" className="word-replay" onClick={replayAll}>
              ↻ 全部重看
            </button>
            <button
              type="button"
              className="vocab-write"
              onClick={() => onPractice?.({ chars, word: item.w, pinyin: item.py })}
            >
              <PenIcon size={14} />
              练习书写
            </button>
          </div>
        </div>
      )}

      <div className="vocab-detail-head">
        <span className="vocab-detail-glyph" aria-hidden="true">
          {item.w}
        </span>
        <div className="vocab-detail-meta">
          <p className="vocab-detail-py">{item.py}</p>
          <div className="word-badges">
            {posLabel(item.pos) && <span className="word-badge">{posLabel(item.pos)}</span>}
            {item.lvl > 0 && (
              <span className="word-badge word-badge-lvl">{levelLabel(item.lvl)}</span>
            )}
          </div>
        </div>
      </div>

      <p className="vocab-detail-gloss">{item.gloss}</p>
      {item.ctx && <p className="word-ctx">{highlight(item.ctx, item.w)}</p>}
      {item.source && <p className="word-source">{item.source}</p>}

      <div className="vocab-detail-foot">
        {ask ? (
          <span className="vocab-confirm" role="group" aria-label={`删除 ${item.w}`}>
            <button type="button" className="vocab-keep" onClick={() => setAsk(false)}>
              取消
            </button>
            <button
              type="button"
              className="vocab-drop"
              onClick={() => {
                removeWord(item)
                onBack?.()
              }}
            >
              确认删除
            </button>
          </span>
        ) : (
          <button type="button" className="vocab-detail-del" onClick={() => setAsk(true)}>
            从生词本移除
          </button>
        )}
      </div>
    </div>
  )
}
