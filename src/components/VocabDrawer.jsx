import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVocab, wordKey } from '../lib/vocab.js'
import VocabList from './VocabList.jsx'

// The same shelf as the 生词本 screen, but it slides in over a test so the
// question stays where it was. Swipe it back the way it came to dismiss.
export default function VocabDrawer({ onClose, onPractice, practiceOpen }) {
  const list = useVocab()
  const navigate = useNavigate()
  const [shown, setShown] = useState(false)
  const [drag, setDrag] = useState(0)
  const start = useRef(null)

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      // the pad is on top of the drawer and owns Escape while it is open
      if (practiceOpen) return
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, practiceOpen])

  const onTouchStart = (e) => {
    const t = e.touches[0]
    start.current = { x: t.clientX, y: t.clientY }
  }

  const onTouchMove = (e) => {
    if (!start.current) return
    const t = e.touches[0]
    const dx = t.clientX - start.current.x
    const dy = t.clientY - start.current.y
    // a vertical gesture belongs to the list, not to the drawer
    if (Math.abs(dy) > Math.abs(dx)) return
    if (dx > 0) setDrag(dx)
  }

  const onTouchEnd = () => {
    if (drag > 90) onClose()
    else setDrag(0)
    start.current = null
  }

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside
        className={`vocab-drawer ${shown ? 'is-shown' : ''} ${drag ? 'is-dragging' : ''}`}
        style={drag ? { transform: `translateX(${drag}px)` } : undefined}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        role="dialog"
        aria-modal="true"
        aria-label="生词本"
      >
        <header className="vocab-drawer-head">
          <div className="vocab-head-copy">
            <h2 className="vocab-title">生词本</h2>
            <p className="vocab-count">{list.length} 个词</p>
          </div>
          <button
            type="button"
            className="vocab-close"
            onClick={onClose}
            aria-label="关闭生词本"
          >
            ×
          </button>
        </header>

        <div className="vocab-drawer-body">
          {list.length === 0 ? (
            <p className="vocab-drawer-empty">
              还没有生词。轻点题目里的词，就能收进来。
            </p>
          ) : (
            <VocabList
              items={list}
              compact
              onSelect={(v) => {
                // the drawer is a shelf, not a reader: the word opens on the
                // 生词本 page, where the meaning and the pad have room
                onClose()
                navigate(`/vocab?w=${encodeURIComponent(wordKey(v))}`)
              }}
              onPractice={(v) =>
                onPractice?.({ chars: Array.from(v.w), word: v.w, pinyin: v.py })
              }
            />
          )}
        </div>
      </aside>
    </div>
  )
}
