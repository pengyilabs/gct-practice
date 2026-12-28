import { useEffect, useMemo, useState } from 'react'
import StrokeOrder from './StrokeOrder.jsx'
import StrokePractice from './StrokePractice.jsx'
import { removeWord } from '../lib/vocab.js'
import { levelLabel, posLabel } from '../lib/dict.js'
import { canDraw } from '../lib/device.js'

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

// The one word view. A passage, the drawer inside a test and the 生词本 page all
// render this, so the order never drifts between them: level, strokes, reading,
// meaning, example, then whatever action the place provides.
export function WordBody({
  w,
  py,
  pos,
  lvl,
  gloss,
  ctx,
  entries = [],
  pick = 0,
  onPick,
  onPractice,
  children,
}) {
  const [replays, setReplays] = useState({})

  const chars = useMemo(() => Array.from(w || ''), [w])
  const showStrokes = chars.length > 0 && chars.length <= 4
  const boxSize = chars.length <= 2 ? 96 : chars.length === 3 ? 80 : 70

  // a different word means different characters: start the drawings fresh
  useEffect(() => {
    setReplays({})
  }, [w])

  const bump = (i) => setReplays((r) => ({ ...r, [i]: (r[i] || 0) + 1 }))

  const posText = posLabel(pos)
  const levelText = lvl > 0 ? levelLabel(lvl) : ''

  // one syllable per character when the reading divides evenly, which is the
  // usual case; when it does not (huār) the reading stays under the row
  const sylls = useMemo(
    () => (py ? String(py).trim().split(/\s+/).filter(Boolean) : []),
    [py]
  )
  const perBox = showStrokes && chars.length > 0 && sylls.length === chars.length

  return (
    <div className="word-body">
      {(levelText || posText) && (
        <p className="word-topline">
          {levelText}
          {levelText && posText ? ' · ' : ''}
          {posText}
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
                {perBox && <span className="stroke-py">{sylls[i]}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {!perBox && <p className="word-pinyin">{py}</p>}

      {entries.length > 1 && (
        <div className="word-readings" role="tablist" aria-label="读音">
          {entries.map((e, i) => (
            <button
              key={e.py + i}
              role="tab"
              aria-selected={i === pick}
              className={`word-reading ${i === pick ? 'is-active' : ''}`}
              onClick={() => onPick?.(i)}
            >
              {e.py}
            </button>
          ))}
        </div>
      )}

      {gloss && <p className="word-gloss">{gloss}</p>}
      {ctx && <p className="word-ctx">{highlight(ctx, w)}</p>}

      {onPractice && showStrokes && canDraw() && (
        <div className="word-tools">
          <button
            type="button"
            className="word-practice"
            onClick={() => onPractice({ chars, word: w, pinyin: py, gloss })}
          >
            <span className="word-practice-mark" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none">
                <rect className="wp-frame" x="1.5" y="1.5" width="37" height="37" rx="9" />
                <path className="wp-grid" d="M20 5v30M5 20h30" />
                <g className="wp-brush" transform="rotate(45 20 20)">
                  <rect x="17.4" y="5" width="5.2" height="16" rx="1.6" />
                  <path d="M17.4 21h5.2L20 26z" />
                </g>
                <path
                  className="wp-stroke"
                  d="M7 32c6-4 9 1 14-2s7-1 11 1"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="word-practice-copy">
              <span className="word-practice-label">练习书写</span>
              <span className="word-practice-sub">跟着笔顺写这个字</span>
            </span>
          </button>
        </div>
      )}

      {children}
    </div>
  )
}

// A word shown in the page's column: from 生词本, where it can be removed, or
// from a level set, where it can be taken in. Same body, same pad, one action
// that depends on which of the two lists you came from.
export default function VocabDetail({
  item,
  saved = true,
  onAdd,
  onBack,
  onRemoved,
  backLabel = '全部生词',
  onPractice,
  inline = false,
  tabs = false,
  tab: tabProp,
  onTab,
}) {
  const [ask, setAsk] = useState(false)

  // adding or removing a word changes what the foot offers: a half-asked
  // question must not follow the word into its new state
  useEffect(() => setAsk(false), [saved, item.w])
  // the page owns the tab so it survives a move to another word: choosing 练习
  // once means the next word opens on the pad too, rather than dropping you back
  // into the text you just left
  const [ownTab, setOwnTab] = useState('detail')
  const tab = tabProp ?? ownTab
  const setTab = onTab ?? setOwnTab

  // the column is wide enough for the pad, so on a touch device the page can
  // teach the strokes in place instead of covering itself with the full screen
  const chars = useMemo(() => Array.from(item.w || ''), [item.w])
  const canPractice = tabs && chars.length > 0 && chars.length <= 4 && canDraw()

  return (
    <div className={`vocab-detail ${inline ? 'is-inline' : ''}`}>
      <button type="button" className="vocab-back" onClick={onBack}>
        ‹ {backLabel}
      </button>

      {canPractice && (
        <div className="vocab-tabs" role="tablist" aria-label={`${item.w} 的查看方式`}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'detail'}
            className={`vocab-tab ${tab === 'detail' ? 'is-active' : ''}`}
            onClick={() => setTab('detail')}
          >
            详情
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'practice'}
            className={`vocab-tab ${tab === 'practice' ? 'is-active' : ''}`}
            onClick={() => setTab('practice')}
          >
            练习
          </button>
        </div>
      )}

      {canPractice && tab === 'practice' ? (
        <StrokePractice
          embedded
          chars={chars}
          word={item.w}
          pinyin={item.py}
          gloss={item.gloss}
        />
      ) : (
        <WordBody
          w={item.w}
          py={item.py}
          lvl={item.lvl}
          gloss={item.gloss}
          onPractice={tabs ? undefined : onPractice}
        >
          <div className="vocab-detail-foot">
            {!saved ? (
              <button
                type="button"
                className="vocab-detail-add"
                onClick={() => onAdd?.(item)}
              >
                ＋ 加入生词本
              </button>
            ) : ask ? (
              <span className="vocab-confirm" role="group" aria-label={`删除 ${item.w}`}>
                <span className="vocab-ask">确定移除「{item.w}」？</span>
                <button type="button" className="vocab-keep" onClick={() => setAsk(false)}>
                  取消
                </button>
                <button
                  type="button"
                  className="vocab-drop"
                  onClick={() => {
                    removeWord(item)
                    onRemoved?.()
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
        </WordBody>
      )}
    </div>
  )
}
