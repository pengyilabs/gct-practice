import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadProgress, fmtTime } from '../lib/storage.js'
import { cloudConfigured } from '../lib/supabase.js'
import { useVocab } from '../lib/vocab.js'
import SettingsSheet from './SettingsSheet.jsx'
import ExamIntroSheet from './ExamIntroSheet.jsx'
import PackCover from './PackCover.jsx'
import { GearIcon } from './Icons.jsx'

function packMeta(t) {
  return t.kind === 'speaking'
    ? `${t.taskCount} 题 · 口语 · 约 ${Math.round(t.durationSec / 60)} 分钟（含准备）`
    : `${t.questionCount} 题 · ${fmtTime(t.durationSec)} 听力音频 · ${
        t.language === 'zh' ? '中文' : t.language
      }`
}

export default function HomeScreen({ manifest, speaking, error }) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('全部')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [intro, setIntro] = useState(null)
  const vocab = useVocab()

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

  // the pack with the most answered questions, so "continue" is real
  const featured = useMemo(() => {
    if (!all.length) return null
    let pick = null
    for (const t of all) {
      const prog = loadProgress(t.id)
      const n = prog?.answers ? Object.keys(prog.answers).length : 0
      if (!pick || n > pick.n) pick = { t, n }
    }
    const t = pick.n > 0 ? pick.t : all[0]
    return { t, answered: pick.t === t ? pick.n : 0 }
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

  const showFeatured = featured && !query.trim() && level === '全部'

  // the featured paper is already on screen as the wide card, so it does not
  // also need a tile: six papers have to fit above the fold on a tablet
  const grid = useMemo(
    () =>
      showFeatured
        ? tests.filter((t) => t.id !== featured.t.id)
        : tests,
    [tests, showFeatured, featured]
  )
  const featuredTotal = featured
    ? featured.t.kind === 'speaking'
      ? featured.t.taskCount
      : featured.t.questionCount
    : 0
  const featuredPct = featuredTotal
    ? Math.min(100, Math.round((featured.answered / featuredTotal) * 100))
    : 0

  return (
    <div className="screen home-screen">
      <header className="home-hero">
        <div className="home-actions">
          <Link
            className="home-settings"
            to="/vocab"
            aria-label={`生词本，已收 ${vocab.length} 个词`}
          >
            生词本{vocab.length > 0 ? ` ${vocab.length}` : ''}
          </Link>
          <button
            className="home-settings"
            onClick={() => setSettingsOpen(true)}
            aria-label="打开设置"
          >
            <GearIcon size={13} /> 设置
          </button>
        </div>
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

      {error && !manifest && <p className="hint-error">加载失败：{error}</p>}
      {!manifest && !error && (
        <div className="home-loading" role="status" aria-live="polite">
          <span className="home-loading-dot" aria-hidden="true" />
          正在加载试卷…
        </div>
      )}

      {showFeatured && (
        <button
          type="button"
          className="featured"
          onClick={() => setIntro(featured.t)}
          aria-label={`查看 ${featured.t.title} 的考试说明`}
        >
          <PackCover level={featured.t.level} seed={featured.t.id} />
          <span className="featured-scrim" />
          <div className="featured-body">
            <span className="featured-kicker">继续练习 · {featured.t.level}</span>
            <h2 className="featured-title">{featured.t.title}</h2>
            <p className="featured-meta">
              {packMeta(featured.t)}
              <span className="featured-count">
                已答 {featured.answered} / {featuredTotal}
              </span>
            </p>
          </div>
          <span className="featured-cta">继续</span>
          <span className="featured-progress" aria-hidden="true">
            <span style={{ width: `${featuredPct}%` }} />
          </span>
        </button>
      )}

      <div className="library">
        {grid.map((t) => {
          const prog = loadProgress(t.id)
          const speakingDone =
            t.kind === 'speaking' && prog?.done ? Object.keys(prog.done).length : 0
          const pct =
            prog && prog.score
              ? prog.score.total / (prog.score.questionCount || t.questionCount || 1)
              : null
          return (
            <button
              type="button"
              key={t.id}
              className="tile"
              onClick={() => setIntro(t)}
              aria-label={`查看 ${t.title} 的考试说明`}
            >
              <PackCover level={t.level} seed={t.id} />
              <div className="tile-body">
                <p className="tile-artist">{t.level}</p>
                <h2 className="tile-title">{t.title}</h2>
                <p className="tile-meta">{packMeta(t)}</p>
                {t.kind === 'speaking' ? (
                  speakingDone > 0 && (
                    <span className="score-badge score-good">
                      已练 {speakingDone}/{t.taskCount}
                    </span>
                  )
                ) : (
                  pct != null && (
                    <span
                      className={`score-badge ${pct >= 0.6 ? 'score-good' : 'score-bad'}`}
                    >
                      上次 {prog.score.total}/
                      {prog.score.questionCount || t.questionCount}
                    </span>
                  )
                )}
              </div>
            </button>
          )
        })}
        {all.length > 0 && tests.length === 0 && (
          <p className="hint">没有匹配的练习卷，换个关键词试试。</p>
        )}
      </div>

      <footer className="home-footer">
        {cloudConfigured()
          ? '练习记录与成绩同步到你的账号'
          : '练习记录与成绩保存在本机浏览器'}
      </footer>

      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
      {intro && <ExamIntroSheet pack={intro} onClose={() => setIntro(null)} />}
    </div>
  )
}
