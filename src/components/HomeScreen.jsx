import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadProgress, fmtTime } from '../lib/storage.js'
import SettingsSheet from './SettingsSheet.jsx'

export default function HomeScreen({ manifest, speaking, error }) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('全部')
  const [settingsOpen, setSettingsOpen] = useState(false)

  const all = useMemo(
    () => [
      ...(manifest || []).map((t) => ({ ...t, kind: 'test' })),
      ...(speaking || []).map((t) => ({ ...t, kind: 'speaking' })),
    ],
    [manifest, speaking]
  )

  const levels = useMemo(() => {
    if (!all.length) return ['全部']
    const set = new Set(all.map((t) => t.level))
    return ['全部', ...Array.from(set)]
  }, [all])

  const tests = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter((t) => {
      const okLevel = level === '全部' || t.level === level
      const okQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.level.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      return okLevel && okQuery
    })
  }, [all, query, level])

  return (
    <div className="screen home-screen">
      <header className="home-hero">
        <button
          className="home-settings"
          onClick={() => setSettingsOpen(true)}
          aria-label="打开设置"
        >
          ⚙ 设置
        </button>
        <div className="hero-badge">UESTC · GCT</div>
        <h1 className="hero-title">
          汉语听力<span className="hero-accent">阅读</span>练习
        </h1>
        <p className="hero-sub">播客式刷题 · 边听边答 · 口语录音练习</p>
      </header>

      <div className="home-controls">
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input
            type="search"
            placeholder="搜索练习卷，如 GCT-202611 或 HSKK5"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="搜索练习卷"
          />
        </div>
        <div className="chip-row" role="tablist" aria-label="等级筛选">
          {levels.map((lv) => (
            <button
              key={lv}
              role="tab"
              aria-selected={level === lv}
              className={`chip ${level === lv ? 'chip-active' : ''}`}
              onClick={() => setLevel(lv)}
            >
              {lv}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="hint-error">加载失败：{error}</p>}
      {!manifest && !error && <p className="hint">正在加载练习列表…</p>}

      <div className="test-list">
        {tests.map((t) => {
          const prog = loadProgress(t.id)
          const speakingDone =
            t.kind === 'speaking' && prog?.done ? Object.keys(prog.done).length : 0
          return (
            <Link
              key={t.id}
              to={t.kind === 'speaking' ? `/speaking/${t.id}` : `/test/${t.id}`}
              className="test-card"
            >
              <div className="test-card-main">
                <div className="test-card-top">
                  <span className="level-tag">{t.level}</span>
                  {t.kind === 'speaking' ? (
                    speakingDone > 0 && (
                      <span className="score-badge score-good">
                        已练 {speakingDone}/{t.taskCount}
                      </span>
                    )
                  ) : (
                    prog &&
                    prog.score && (
                      <span
                        className={`score-badge ${
                          prog.score.total /
                            (prog.score.questionCount || t.questionCount) >=
                          0.6
                            ? 'score-good'
                            : 'score-bad'
                        }`}
                      >
                        上次 {prog.score.total}/
                        {prog.score.questionCount || t.questionCount}
                      </span>
                    )
                  )}
                </div>
                <h2 className="test-card-title">{t.title}</h2>
                <p className="test-card-meta">
                  {t.kind === 'speaking'
                    ? `${t.taskCount} 题 · 口语 · 约 ${Math.round(
                        t.durationSec / 60
                      )} 分钟（含准备）`
                    : `${t.questionCount} 题 · ${fmtTime(t.durationSec)} 听力音频 · ${
                        t.language === 'zh' ? '中文' : t.language
                      }`}
                </p>
              </div>
              <div className="test-card-arrow" aria-hidden="true">
                ›
              </div>
            </Link>
          )
        })}
        {all.length > 0 && tests.length === 0 && (
          <p className="hint">没有匹配的练习卷，换个关键词试试。</p>
        )}
      </div>

      <footer className="home-footer">
        练习记录与成绩保存在本机浏览器（localStorage）
      </footer>

      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </div>
  )
}
