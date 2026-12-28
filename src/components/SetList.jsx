import { useEffect, useRef, useState } from 'react'
import { wordKey } from '../lib/vocab.js'

// A level holds a thousand words or more, so the list arrives in pages as you
// reach the bottom rather than mounting every row at once.
const PAGE = 150

// Every word of one HSK level, whether or not it was ever saved. The row says
// which ones are already in 生词本, so the shelf and the set never disagree.
export default function SetList({ items, savedKeys, activeKey, onSelect, onAdd }) {
  const [shown, setShown] = useState(PAGE)
  const sentinel = useRef(null)

  useEffect(() => setShown(PAGE), [items])

  useEffect(() => {
    const el = sentinel.current
    if (!el || shown >= items.length) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown((n) => Math.min(items.length, n + PAGE))
        }
      },
      { rootMargin: '400px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [items, shown])

  if (!items.length) return null

  return (
    <div className="vocab-list">
      {items.slice(0, shown).map((v) => {
        const key = wordKey(v)
        const saved = savedKeys.has(key)
        return (
          <div className={`vocab-row ${key === activeKey ? 'is-current' : ''}`} key={key}>
            <button type="button" className="vocab-main" onClick={() => onSelect(v)}>
              <span className="vocab-word">{v.w}</span>
              <span className="vocab-py">{v.py}</span>
              <span className="vocab-gloss">{v.gloss}</span>
            </button>

            {saved ? (
              <span className="vocab-in" title="已在生词本" aria-label="已在生词本">
                ✓
              </span>
            ) : (
              <button
                type="button"
                className="vocab-add"
                onClick={() => onAdd(v)}
                aria-label={`把「${v.w}」加入生词本`}
              >
                ＋
              </button>
            )}
          </div>
        )
      })}

      {shown < items.length && <div ref={sentinel} className="vocab-more" aria-hidden="true" />}
    </div>
  )
}
