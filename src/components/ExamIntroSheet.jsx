import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { loadProgress } from '../lib/storage.js'
import PackCover from './PackCover.jsx'

// a briefing, not a page: explains the format and lets you back out
export default function ExamIntroSheet({ pack, onClose }) {
  const navigate = useNavigate()
  const speaking = pack.kind === 'speaking'
  const [data, setData] = useState(null)

  useEffect(() => {
    let alive = true
    const url = speaking
      ? `/speaking/${pack.id}/pack.json`
      : `/tests/${pack.id}/pack.json`
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive) setData(d)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [pack.id, speaking])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const sections = data?.sections || []
  const onceOnly = sections.some((s) => (s.instruction || '').includes('只听一遍'))
  const total = speaking ? pack.taskCount : pack.questionCount
  const minutes =
    data?.timeLimitMin || Math.round((data?.durationSec || pack.durationSec || 0) / 60)
  const progress = loadProgress(pack.id)
  const answered = progress?.answers ? Object.keys(progress.answers).length : 0

  const start = () => {
    navigate(speaking ? `/speaking/${pack.id}` : `/test/${pack.id}`)
    onClose()
  }

  return (
    <div className="sheet-overlay" role="dialog" aria-label={`${pack.title} 考试说明`} onClick={onClose}>
      <div className="intro-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        <div className="intro-head">
          <PackCover level={pack.level} seed={pack.id} className="intro-cover" />
          <div className="intro-head-copy">
            <p className="intro-level">{pack.level}</p>
            <h2 className="intro-title">{pack.title}</h2>
            <p className="intro-meta">
              {total} 题{minutes ? ` · 约 ${minutes} 分钟` : ''}
            </p>
          </div>
          <button className="settings-close" onClick={onClose} aria-label="关闭说明">
            ×
          </button>
        </div>

        {data?.description && <p className="intro-lede">{data.description}</p>}

        {sections.length > 0 && (
          <div className="intro-sections">
            {sections.map((s) => {
              const count = s.from && s.to ? s.to - s.from + 1 : null
              return (
                <div className="intro-section" key={s.id}>
                  <div className="intro-section-main">
                    <p className="intro-section-title">
                      {s.part} · {s.title}
                    </p>
                    {s.instruction && (
                      <p className="intro-section-note">{s.instruction}</p>
                    )}
                  </div>
                  {count != null && <span className="intro-section-count">{count} 题</span>}
                </div>
              )
            })}
          </div>
        )}

        <p className="intro-rule">
          {onceOnly ? (
            <>
              <strong>听力只播一遍</strong>，和真实考试一致；练习时仍可暂停或重听。
            </>
          ) : (
            <>
              <strong>练习模式</strong>：音频可以随时暂停、拖动或重听。
            </>
          )}
        </p>

        <div className="intro-actions">
          <button type="button" className="intro-cancel" onClick={onClose}>
            取消
          </button>
          <button type="button" className="intro-start" onClick={start}>
            {answered > 0 ? `继续练习 · 已答 ${answered}` : '开始练习'}
          </button>
        </div>
      </div>
    </div>
  )
}
