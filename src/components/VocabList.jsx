import { useState } from 'react'
import { removeWord, wordKey } from '../lib/vocab.js'
import { levelShort } from '../lib/dict.js'
import { canDraw } from '../lib/device.js'
import { PenIcon } from './Icons.jsx'

// one list, two containers: the 生词本 screen and the drawer inside a test
export default function VocabList({
  items,
  compact = false,
  onSelect,
  onPractice,
  activeKey = '',
}) {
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
            } ${key === activeKey ? 'is-current' : ''}`}
            key={key}
          >
            <button type="button" className="vocab-main" onClick={() => onSelect?.(v)}>
              <span className="vocab-word">{v.w}</span>
              <span className="vocab-py">{v.py}</span>
              {v.lvl > 0 && <span className="vocab-lvl">{levelShort(v.lvl)}</span>}
              <span className="vocab-gloss">{v.gloss}</span>
            </button>

            {onPractice && canDraw() && (
              <button
                type="button"
                className="vocab-pen"
                onClick={() => onPractice(v)}
                aria-label={`练习写「${v.w}」`}
              >
                <PenIcon size={14} />
              </button>
            )}

            {asking ? (
              <span className="vocab-confirm" role="group" aria-label={`删除 ${v.w}`}>
                <span className="vocab-ask">移除？</span>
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
