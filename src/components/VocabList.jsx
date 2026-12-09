import { useState } from 'react'
import { removeWord, wordKey } from '../lib/vocab.js'
import { useWordLookup } from './WordLookup.jsx'

// one list, two containers: the 生词本 screen and the drawer inside a test
export default function VocabList({ items, compact = false }) {
  const open = useWordLookup()
  const [pending, setPending] = useState(null)

  const confirmRemove = (item) => {
    removeWord(item)
    setPending(null)
  }

  return (
    <div className="vocab-list">
      {items.map((v) => {
        const key = wordKey(v)
        const asking = pending === key
        return (
          <div
            className={`vocab-row ${compact ? 'is-compact' : ''} ${
              asking ? 'is-confirming' : ''
            }`}
            key={key}
          >
            <button
              type="button"
              className="vocab-main"
              onClick={() =>
                open(
                  v.w,
                  [{ w: v.w, py: v.py, pos: v.pos, gloss: v.gloss, lvl: v.lvl }],
                  v.ctx,
                  v.source
                )
              }
            >
              <span className="vocab-word">{v.w}</span>
              <span className="vocab-py">{v.py}</span>
              <span className="vocab-gloss">{v.gloss}</span>
              {v.source && <span className="vocab-source">{v.source}</span>}
            </button>

            {asking ? (
              <span className="vocab-confirm" role="group" aria-label={`删除 ${v.w}`}>
                <button type="button" className="vocab-keep" onClick={() => setPending(null)}>
                  取消
                </button>
                <button
                  type="button"
                  className="vocab-drop"
                  onClick={() => confirmRemove(v)}
                >
                  删除
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="vocab-del"
                onClick={() => setPending(key)}
                aria-label={`删除 ${v.w}`}
              >
                删除
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
