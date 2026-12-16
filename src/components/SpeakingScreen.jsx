import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SettingsSheet from './SettingsSheet.jsx'
import PackCover from './PackCover.jsx'
import { GearIcon } from './Icons.jsx'
import { fmtTime, loadProgress, saveProgress } from '../lib/storage.js'
import { cloudConfigured } from '../lib/supabase.js'

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return ''
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  return types.find((t) => MediaRecorder.isTypeSupported(t)) || ''
}

export default function SpeakingScreen() {
  const { id } = useParams()
  const [pack, setPack] = useState(null)
  const [error, setError] = useState(null)
  const [idx, setIdx] = useState(0)
  const [done, setDone] = useState({})

  const [phase, setPhase] = useState('idle') // idle | prep | ready | answer
  const [remaining, setRemaining] = useState(0)
  const [recording, setRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const [recUrl, setRecUrl] = useState(null)
  const [micError, setMicError] = useState(null)
  const [audioPlaying, setAudioPlaying] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const audioRef = useRef(null)
  const timerRef = useRef(null)
  const endAtRef = useRef(0)
  const recRef = useRef(null)
  const chunksRef = useRef([])
  const streamRef = useRef(null)
  const recStartRef = useRef(0)
  const recUrlRef = useRef(null)
  const taskNRef = useRef(1)
  const startingRef = useRef(false)

  // ---- load pack + saved practice records ------------------------------
  useEffect(() => {
    let alive = true
    fetch(`/speaking/${id}/pack.json`)
      .then((r) => {
        if (!r.ok) throw new Error('pack fetch failed: ' + r.status)
        return r.json()
      })
      .then((p) => {
        if (!alive) return
        setPack(p)
        const prog = loadProgress(p.id)
        if (prog && prog.done) setDone(prog.done)
      })
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [id])

  // ---- countdown --------------------------------------------------------
  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const begin = useCallback((seconds, nextPhase) => {
    stopTimer()
    endAtRef.current = Date.now() + seconds * 1000
    setPhase(nextPhase)
    setRemaining(seconds)
    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000))
      setRemaining(left)
      if (left <= 0) {
        stopTimer()
        setPhase((p) => (p === 'prep' ? 'ready' : p))
      }
    }, 250)
  }, [])

  const stopRecording = useCallback(() => {
    stopTimer()
    const rec = recRef.current
    if (rec && rec.state !== 'inactive') rec.stop()
    else {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setRecording(false)
    setPhase('idle')
    setRemaining(0)
  }, [])

  // answer time is up: stop the recording too
  useEffect(() => {
    if (phase === 'answer' && remaining === 0) stopRecording()
  }, [phase, remaining, stopRecording])

  const startAnswer = useCallback(async () => {
    if (startingRef.current) return
    startingRef.current = true
    setMicError(null)
    setRecUrl(null)
    setRecSeconds(0)
    const task = pack?.tasks[idx]
    if (!task) {
      startingRef.current = false
      return
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      startingRef.current = false
      setMicError('当前浏览器不支持录音，仍可使用计时练习。')
      begin(task.answerSec, 'answer')
      return
    }

    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      startingRef.current = false
      setMicError('无法使用麦克风。请允许浏览器访问麦克风后重试（需要 HTTPS 或 localhost）。')
      return
    }

    streamRef.current = stream
    const mime = pickMime()
    let rec
    try {
      rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    } catch {
      stream.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      startingRef.current = false
      setMicError('当前浏览器无法创建录音，仍可使用计时练习。')
      begin(task.answerSec, 'answer')
      return
    }

    const taskN = task.n
    taskNRef.current = taskN
    chunksRef.current = []
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
    }
    rec.onstop = () => {
      const seconds = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000))
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      setRecording(false)
      if (taskNRef.current === taskN) {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
        if (recUrlRef.current) URL.revokeObjectURL(recUrlRef.current)
        const url = URL.createObjectURL(blob)
        recUrlRef.current = url
        setRecUrl(url)
        setRecSeconds(seconds)
      }
      setDone((prev) => {
        const next = { ...prev, [taskN]: { at: Date.now(), seconds } }
        const prog = loadProgress(pack.id) || {}
        saveProgress(pack.id, { ...prog, done: next })
        return next
      })
    }

    recRef.current = rec
    rec.start(250)
    recStartRef.current = Date.now()
    startingRef.current = false
    setRecording(true)
    begin(task.answerSec, 'answer')
  }, [pack, idx, begin])

  // ---- task audio -------------------------------------------------------
  const pauseAudio = () => {
    const a = audioRef.current
    if (a && !a.paused) a.pause()
  }

  const toggleTaskAudio = () => {
    const a = audioRef.current
    const task = pack?.tasks[idx]
    if (!a || !task || task.audioStart == null) return
    if (!a.paused) {
      a.pause()
      return
    }
    const outside =
      a.currentTime < task.audioStart - 0.3 || a.currentTime > task.audioEnd - 0.4
    if (outside) a.currentTime = task.audioStart
    a.play().catch(() => {})
  }

  const goTask = (i) => {
    if (!pack) return
    const next = Math.max(0, Math.min(i, pack.tasks.length - 1))
    if (next === idx) return
    if (recording) stopRecording()
    pauseAudio()
    stopTimer()
    taskNRef.current = pack.tasks[next].n
    setIdx(next)
    setPhase('idle')
    setRemaining(0)
    setMicError(null)
    setRecSeconds(0)
    setRecUrl(null)
    if (recUrlRef.current) {
      URL.revokeObjectURL(recUrlRef.current)
      recUrlRef.current = null
    }
  }

  // ---- cleanup ----------------------------------------------------------
  useEffect(() => {
    return () => {
      stopTimer()
      const rec = recRef.current
      if (rec && rec.state !== 'inactive') rec.stop()
      streamRef.current?.getTracks().forEach((t) => t.stop())
      if (recUrlRef.current) URL.revokeObjectURL(recUrlRef.current)
    }
  }, [])

  if (error) {
    return (
      <div className="screen screen-center">
        <p>加载失败：{error}</p>
        <Link className="btn-primary" to="/">
          返回首页
        </Link>
      </div>
    )
  }
  if (!pack) {
    return (
      <div className="screen screen-center">
        <p className="hint">正在加载口语练习…</p>
      </div>
    )
  }

  const task = pack.tasks[idx]
  const section = pack.sections.find((s) => s.id === task.section)
  const doneCount = pack.tasks.filter((t) => done[t.n]).length
  const base = `/speaking/${pack.id}/`
  const prepLabel = fmtTime(task.prepSec)
  const answerLabel = fmtTime(task.answerSec)
  const timerActive = phase === 'prep' || phase === 'answer'

  return (
    <div className="screen speaking-screen">
      <header className="sp-head">
        <div className="article-nav">
          <Link className="cancel-btn" to="/">
            ← 返回首页
          </Link>
          <div className="article-utils">
            <div className="np">
              <PackCover level={pack.level} seed={pack.id} />
              <span className="np-pack">{pack.title}</span>
            </div>
            <button
              className="icon-btn"
              onClick={() => setSettingsOpen(true)}
              aria-label="打开设置"
            >
              <GearIcon size={16} />
            </button>
          </div>
        </div>
        <h1 className="sp-heading">口语专项练习</h1>
        <p className="sp-sub">{pack.description}</p>
        <div className="sp-chips" role="tablist" aria-label="口语题目">
          {pack.tasks.map((t, i) => (
            <button
              key={t.n}
              role="tab"
              aria-selected={i === idx}
              className={`sp-chip ${i === idx ? 'sp-chip-active' : ''} ${
                done[t.n] ? 'sp-chip-done' : ''
              }`}
              onClick={() => goTask(i)}
            >
              <span>第 {t.n} 题</span>
              <small>{done[t.n] ? '已练' : t.title}</small>
            </button>
          ))}
        </div>
        <p className="sp-progress">
          已练 {doneCount} / {pack.tasks.length} 题
        </p>
      </header>

      <main className="sp-main">
        <article className="sp-card">
          <div className="sp-card-head">
            <span className="sp-part">
              {section.part} · {section.title}
            </span>
            <span className="q-label">第 {task.n} 题</span>
          </div>
          <h2 className="sp-task-title">{task.title}</h2>
          <p className="sp-instr">{section.instruction}</p>
          <p className="sp-prompt">{task.prompt}</p>

          {task.audioStart != null && (
            <div className="sp-audio">
              <button
                className={`sp-play ${audioPlaying ? 'is-playing' : ''}`}
                onClick={toggleTaskAudio}
              >
                {audioPlaying ? '⏸ 暂停录音' : '▶ 播放本题录音'}
              </button>
              <span className="sp-audio-hint">
                考试时只播放一遍，练习中可以反复听
              </span>
            </div>
          )}

          {task.type === 'picture' && (
            <div className="sp-pics">
              {(task.images || []).map((src, i) => (
                <img
                  key={src}
                  className="sp-pic"
                  src={base + src}
                  alt={`看图说话 第 ${i + 1} 幅图`}
                  loading="eager"
                  decoding="async"
                />
              ))}
            </div>
          )}

          <div className={`sp-timer ${phase === 'answer' ? 'is-answer' : ''}`}>
            {phase === 'idle' && (
              <>
                <span className="sp-timer-label">
                  {task.prepSec > 0 ? `准备 ${prepLabel} · 回答 ${answerLabel}` : `答题 ${answerLabel}`}
                </span>
                <span className="sp-timer-value">{fmtTime(task.answerSec)}</span>
              </>
            )}
            {phase === 'prep' && (
              <>
                <span className="sp-timer-label">准备时间</span>
                <span className="sp-timer-value">{fmtTime(remaining)}</span>
              </>
            )}
            {phase === 'ready' && (
              <>
                <span className="sp-timer-label">准备结束，可以开始回答</span>
                <span className="sp-timer-value">{fmtTime(task.answerSec)}</span>
              </>
            )}
            {phase === 'answer' && (
              <>
                <span className="sp-timer-label">
                  <i className={`rec-dot ${recording ? 'is-on' : ''}`} aria-hidden="true" />
                  {recording ? '正在录音 · 回答时间' : '回答时间'}
                </span>
                <span className="sp-timer-value">{fmtTime(remaining)}</span>
              </>
            )}
          </div>

          <div className="sp-actions">
            {phase === 'idle' && !recording && (
              <>
                {task.prepSec > 0 && (
                  <button className="btn-ghost" onClick={() => begin(task.prepSec, 'prep')}>
                    开始准备（{prepLabel}）
                  </button>
                )}
                <button className="btn-primary" onClick={startAnswer}>
                  {recUrl ? '再录一次' : '开始回答并录音'}
                </button>
              </>
            )}
            {phase === 'prep' && (
              <>
                <button className="btn-ghost" onClick={() => begin(0, 'ready')}>
                  跳过准备
                </button>
                <button className="btn-primary" onClick={startAnswer}>
                  开始回答
                </button>
              </>
            )}
            {phase === 'ready' && (
              <button className="btn-primary" onClick={startAnswer}>
                开始回答并录音
              </button>
            )}
            {phase === 'answer' && (
              <button className="btn-danger" onClick={stopRecording}>
                结束回答
              </button>
            )}
          </div>

          {micError && <p className="hint-error">{micError}</p>}

          {recUrl && (
            <div className="sp-playback">
              <p className="sp-playback-title">
                本次录音 · {fmtTime(recSeconds)}
                <span className="sp-playback-hint">仅保存在本机内存，刷新后需重新录</span>
              </p>
              <audio controls src={recUrl} preload="metadata">
                <track kind="captions" />
              </audio>
            </div>
          )}

          {done[task.n] && task.reference && (
            <details className="sp-reference">
              <summary>查看参考原文（练完再对照）</summary>
              <p>{task.reference}</p>
            </details>
          )}
        </article>

        <nav className="sp-nav" aria-label="切换题目">
          <button
            className="btn-ghost"
            onClick={() => goTask(idx - 1)}
            disabled={idx === 0}
          >
            ← 上一题
          </button>
          <button
            className="btn-ghost"
            onClick={() => goTask(idx + 1)}
            disabled={idx >= pack.tasks.length - 1}
          >
            下一题 →
          </button>
        </nav>

        <footer className="sp-foot">
          {cloudConfigured()
            ? '练习记录同步到你的账号；录音不会上传到任何服务器。'
            : '练习记录保存在本机浏览器；录音不会上传到任何服务器。'}
        </footer>
      </main>

      <audio
        ref={audioRef}
        src={base + pack.audio}
        preload="metadata"
        onPlay={() => setAudioPlaying(true)}
        onPause={() => setAudioPlaying(false)}
        onEnded={() => setAudioPlaying(false)}
        onTimeUpdate={(e) => {
          const a = e.currentTarget
          if (task.audioEnd != null && a.currentTime >= task.audioEnd && !a.paused) {
            a.pause()
          }
        }}
      >
        <track kind="captions" />
      </audio>

      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </div>
  )
}
