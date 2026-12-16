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

// One saved word, with room for what a row cannot show: the sentence it came
// from, the stroke order, and the pad. It reads the same in the 生词本 page and
// inside the drawer, where `inline` keeps the back link visible.
export default function VocabDetail({ item, onBack, onPractice, inline = false }) {
  const [tab, setTab] = useState('meaning')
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
    <div className={`vocab-detail ${inline ? 'is-inline' : ''}`}>
      <button type="button" className="vocab-back" onClick={onBack}>
        ‹ 全部生词
      </button>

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

      <div className="seg-tabs" role="tablist" aria-label="查看">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'meaning'}
          className={`seg-tab ${tab === 'meaning' ? 'is-active' : ''}`}
          onClick={() => setTab('meaning')}
        >
          意思
        </button>
        {showStrokes && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'write'}
            className={`seg-tab ${tab === 'write' ? 'is-active' : ''}`}
            onClick={() => setTab('write')}
          >
            笔顺
          </button>
        )}
      </div>

      {tab === 'meaning' ? (
        <div className="vocab-pane">
          <p className="vocab-detail-gloss">{item.gloss}</p>
          {item.ctx && <p className="word-ctx">{highlight(item.ctx, item.w)}</p>}
          {item.source && <p className="word-source">{item.source}</p>}
        </div>
      ) : (
        <div className="vocab-pane">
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
