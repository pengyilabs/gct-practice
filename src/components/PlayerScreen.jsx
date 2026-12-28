import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import QuestionCard from './QuestionCard.jsx'
import ControlBar from './ControlBar.jsx'
import ScoreSummary from './ScoreSummary.jsx'
import SettingsSheet from './SettingsSheet.jsx'
import PackCover from './PackCover.jsx'
import { ChevronIcon, PlayIcon, CheckIcon, BookIcon, ExitIcon, ResetIcon } from './Icons.jsx'
import { loadProgress, saveProgress, resetProgress } from '../lib/storage.js'
import { loadDict } from '../lib/dict.js'
import { useVocab } from '../lib/vocab.js'
import { useVocabPanel } from './WordLookup.jsx'

export default function PlayerScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const openVocab = useVocabPanel()
  const vocab = useVocab()
  const [pack, setPack] = useState(null)
  const [error, setError] = useState(null)

  const [answers, setAnswers] = useState({})
  const [essays, setEssays] = useState({})
  const [score, setScore] = useState(null)
  const [scoreOpen, setScoreOpen] = useState(false)
  const [gridOpen, setGridOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [focusN, setFocusN] = useState(1)
  const [menuOpen, setMenuOpen] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [audioError, setAudioError] = useState(null)

  const audioRef = useRef(null)
  // true while a seek is in flight and playback should start as soon as it lands
  const pendingPlay = useRef(false)
  const fallbackTried = useRef(false)
  // Where playback is supposed to be. An element without a timeline cannot take
  // a position — and iOS drops the request instead of remembering it — so a tap
  // on 听本题 in the seconds before metadata arrives used to start the recording
  // from zero. The position is parked here and applied as soon as the element is
  // ready; it also survives a reload of the same file (stall retry, fallback).
  const wantPos = useRef(null)
  const seekTries = useRef(0)

  // ---- load pack + saved progress -------------------------------------
  useEffect(() => {
    let alive = true
    fetch(`/tests/${id}/pack.json`)
      .then((r) => {
        if (!r.ok) throw new Error('pack fetch failed: ' + r.status)
        return r.json()
      })
      .then((p) => {
        if (!alive) return
        setPack(p)
        fallbackTried.current = false
        pendingPlay.current = false
        // a position from the previous paper means nothing in this recording
        wantPos.current = null
        seekTries.current = 0
        setAudioError(null)
        setBuffering(false)
        const prog = loadProgress(p.id)
        if (prog) {
          setAnswers(prog.answers || {})
          setEssays(prog.essays || {})
          setScore(prog.score || null)
          // where you stopped is part of the record: another device, or this
          // one tomorrow, lands on the same question instead of the first
          setFocusN(Math.min(Math.max(1, prog.n || 1), p.questions.length))
        }
      })
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [id])

  // the dictionary is only needed once a word is tapped, but fetching it while
  // the pack loads keeps the first tap instant
  useEffect(() => {
    loadDict()
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  // ---- warm the image cache so picture questions switch instantly -------
  useEffect(() => {
    if (!pack) return
    pack.questions.forEach((q) => {
      if (q.type === 'picture' && q.image) {
        const img = new Image()
        img.src = `/tests/${pack.id}/${q.image}`
      }
    })
  }, [pack])

  // ---- persistence -----------------------------------------------------
  const persist = useCallback(
    (nextAnswers, nextScore, nextEssays) => {
      saveProgress(id, {
        answers: nextAnswers,
        score: nextScore,
        essays: nextEssays ?? essays,
        n: focusN,
      })
    },
    [id, essays, focusN]
  )

  const selectAnswer = useCallback(
    (n, key) => {
      setAnswers((prev) => {
        const next = { ...prev, [n]: key }
        persist(next, score, essays)
        return next
      })
    },
    [persist, score, essays]
  )

  // typing an essay used to write the whole record to localStorage on every
  // keystroke, which is what makes an iPad feel sticky while writing. Coalesce
  // the writes, and flush the last one when the player goes away.
  const essayTimer = useRef(null)
  const pendingEssay = useRef(null)

  const flushEssay = useCallback(() => {
    if (essayTimer.current) {
      clearTimeout(essayTimer.current)
      essayTimer.current = null
    }
    if (!pendingEssay.current) return
    saveProgress(id, pendingEssay.current)
    pendingEssay.current = null
  }, [id])

  useEffect(() => flushEssay, [flushEssay])

  // moving between questions is worth keeping too: it is what "continue where
  // I left off" means when the same paper is opened somewhere else
  const savedN = useRef(0)
  useEffect(() => {
    if (!pack || savedN.current === focusN) return
    savedN.current = focusN
    saveProgress(id, { answers, score, essays, n: focusN })
  }, [pack, id, answers, score, essays, focusN])

  const changeEssay = useCallback(
    (n, text) => {
      setEssays((prev) => {
        const next = { ...prev, [n]: text }
        pendingEssay.current = { answers, score, essays: next, n: focusN }
        if (!essayTimer.current) {
          essayTimer.current = setTimeout(() => {
            essayTimer.current = null
            flushEssay()
          }, 500)
        }
        return next
      })
    },
    [answers, score, flushEssay, focusN]
  )

  // ---- question = track helpers ---------------------------------------
  const focusQ = pack
    ? pack.questions.find((q) => q.n === focusN) || pack.questions[0]
    : null

  // playback can reject while the new position is still loading. Keep the
  // request pending and let onSeeked/onCanPlay start it instead of failing
  // silently.
  const attemptPlay = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    setAudioError(null)
    const p = a.play()
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return
        // Safari rejects play() while the file is still being fetched or a seek
        // is in flight. That is not a broken recording: keep the request pending
        // and let onSeeked / onCanPlay start it. Only a real media error is
        // worth putting in front of the reader.
        pendingPlay.current = true
        if (a.error) {
          setBuffering(false)
          setAudioError('音频加载失败')
        }
      })
    }
  }, [])

  // a seek is committed once, on release. While it lands the control bar shows
  // "缓冲中…"; if it was playing before, playback resumes from the new spot.
  const seek = useCallback(
    (t, playAfter = false) => {
      const a = audioRef.current
      if (!a) return
      const target = Math.max(0, Math.min(t, a.duration || t))
      wantPos.current = target
      seekTries.current = 0
      const wasPlaying = !a.paused
      if (wasPlaying || playAfter) pendingPlay.current = true
      setCurrentTime(target)
      // readyState 0 means there is no duration to seek against yet: park the
      // request (onLoadedMetadata applies it) rather than let the browser start
      // at the beginning
      if (a.readyState < 1) {
        setBuffering(true)
        if (playAfter) attemptPlay()
        return
      }
      if (Math.abs(a.currentTime - target) < 0.05) {
        if (playAfter) attemptPlay()
        else if (!wasPlaying) setBuffering(false)
        return
      }
      if (wasPlaying) a.pause()
      setBuffering(true)
      a.currentTime = target
      // keep the play() call inside the user gesture for iOS; if the seek is
      // still in flight the browser waits, and onSeeked retries if it rejected
      if (playAfter) attemptPlay()
    },
    [attemptPlay]
  )

  const retryAudio = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    // read the position from the element, not from state: this callback has to
    // stay stable so the stall watchdog below is not reset on every tick. A
    // parked position wins, because before metadata the element still reports 0
    const target = wantPos.current ?? a.currentTime ?? 0
    wantPos.current = target
    setAudioError(null)
    setBuffering(true)
    pendingPlay.current = true
    a.load()
  }, [])

  // A mobile stream that stalls can stay stalled: the element keeps reporting
  // "waiting" and never re-issues the request, so the reader is left looking at
  // 缓冲中 forever. Reload and seek back on our own, at most twice, before
  // leaving the manual 重试 link as the last resort.
  const [stallTick, setStallTick] = useState(0)
  const stallGuard = useRef({ pos: -1, tries: 0 })

  useEffect(() => {
    if (!buffering) return undefined
    const timer = setTimeout(() => {
      const a = audioRef.current
      if (!a) return
      const moved = Math.abs(a.currentTime - stallGuard.current.pos) > 5
      if (!moved && stallGuard.current.tries >= 2) return
      stallGuard.current = {
        pos: a.currentTime,
        tries: moved ? 1 : stallGuard.current.tries + 1,
      }
      retryAudio()
      setStallTick((t) => t + 1)
    }, 10000)
    return () => clearTimeout(timer)
  }, [buffering, stallTick, retryAudio])

  const inFocusSeg = useCallback(() => {
    const a = audioRef.current
    if (!a || !focusQ || focusQ.audioStart == null) return false
    return a.currentTime >= focusQ.audioStart && a.currentTime < focusQ.audioEnd
  }, [focusQ])

  // the bar is one recording: play/pause only, seeking is the slider's job
  const togglePlay = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    if (!a.paused) {
      pendingPlay.current = false
      a.pause()
      return
    }
    pendingPlay.current = true
    if (a.readyState < 3) setBuffering(true)
    attemptPlay()
  }, [attemptPlay])

  // jump to the current question's audio segment and play it
  const playQuestion = useCallback(() => {
    const a = audioRef.current
    if (!a || !focusQ || focusQ.audioStart == null) return
    if (inFocusSeg() && !a.paused) return
    if (inFocusSeg()) {
      pendingPlay.current = true
      attemptPlay()
      return
    }
    seek(focusQ.audioStart, true)
  }, [focusQ, inFocusSeg, seek, attemptPlay])

  // a jump this far has probably not been buffered yet, and mobile browsers keep
  // playing the old buffer until the seek lands, which sounds like the previous
  // question: stop first, and pick playback back up once the new spot is ready
  const seekForQuestion = useCallback(
    (t) => {
      const a = audioRef.current
      if (!a) return
      const target = Math.max(0, Math.min(t, a.duration || t))
      if (!a.paused && Math.abs(a.currentTime - target) < 0.5) return
      seek(target)
    },
    [seek]
  )

  // moving to a question parks the recording at that question's start, so the
  // slider always shows where you are; reading questions have no audio, so
  // leaving the listening part stops playback instead of talking over the text
  const goTo = useCallback(
    (n) => {
      if (!pack) return
      const next = Math.max(1, Math.min(n, pack.questions.length))
      setFocusN(next)
      const q = pack.questions.find((item) => item.n === next)
      if (q && q.audioStart != null) {
        seekForQuestion(q.audioStart)
        return
      }
      pendingPlay.current = false
      audioRef.current?.pause()
    },
    [pack, seekForQuestion]
  )

  // resuming also parks the recording at that question, and tries to start it
  // there. iOS may refuse to play without a tap — attemptPlay ignores that, so
  // the play button is simply one tap away, already at the right spot.
  const resumed = useRef(false)
  useEffect(() => {
    if (!pack || resumed.current || focusN <= 1) return
    resumed.current = true
    const q = pack.questions.find((item) => item.n === focusN)
    if (q && q.audioStart != null) seek(q.audioStart, true)
  }, [pack, focusN, seek])

  const changeRate = useCallback((r) => {
    setRate(r)
    if (audioRef.current) audioRef.current.playbackRate = r
  }, [])

  // ---- scoring ---------------------------------------------------------
  const submit = useCallback(() => {
    if (!pack) return
    // writing may still be queued; land it before the score replaces the record
    flushEssay()
    const bySection = {}
    let total = 0
    let scored = 0
    const wrong = []
    for (const q of pack.questions) {
      if (q.graded === false) continue
      scored += 1
      const sec = pack.sections.find((s) => s.id === q.section)
      const name = sec ? sec.part : '其他'
      if (!bySection[name]) bySection[name] = { correct: 0, total: 0 }
      bySection[name].total += 1
      if (answers[q.n] === q.answer) {
        total += 1
        bySection[name].correct += 1
      } else {
        wrong.push(q.n)
      }
    }
    const s = { total, questionCount: scored, bySection, wrong, at: Date.now() }
    setScore(s)
    persist(answers, s, essays)
    setScoreOpen(true)
  }, [pack, answers, essays, persist, flushEssay])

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
  if (!pack) return <div className="screen screen-center"><p className="hint">正在加载练习…</p></div>

  const total = pack.questions.length
  const isDone = (q) =>
    q.type === 'essay' ? (essays[q.n] || '').trim().length > 0 : answers[q.n] != null
  const answeredCount = pack.questions.filter(isDone).length
  const base = `/tests/${pack.id}/`
  const sectionOf = (q) => pack.sections.find((s) => s.id === q.section)
  const focusSection = sectionOf(focusQ)
  const titleParts = focusSection ? focusSection.title.split(' · ') : []
  const kicker =
    titleParts.length > 1 ? `${focusSection.part} · ${titleParts[0]}` : focusSection?.part
  const headline =
    titleParts.length > 1 ? titleParts.slice(1).join(' · ') : focusSection?.title

  return (
    <div className="screen player-screen">
      <div className="player-main">
        <div className="q-focus">
          <div className="article-nav">
                <div className={`pack-menu-wrap ${menuOpen ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className={`np np-btn ${menuOpen ? 'is-open' : ''}`}
                    onClick={() => {
                      if (!menuOpen) {
                        // opening the menu is a pause: nothing should play while
                        // the reader is deciding whether to leave
                        pendingPlay.current = false
                        audioRef.current?.pause()
                      }
                      setMenuOpen((v) => !v)
                    }}
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                    aria-label={`${pack.title}，打开练习菜单`}
                  >
                    <PackCover level={pack.level} seed={pack.id} />
                    <span className="np-pack">{pack.title}</span>
                    <ChevronIcon size={13} />
                  </button>

                  {menuOpen && (
                    <>
                      <div
                        className="pack-menu-scrim"
                        onClick={() => setMenuOpen(false)}
                      />
                      <div className="pack-menu" role="menu">
                        <button
                          type="button"
                          role="menuitem"
                          className="pack-menu-row"
                          onClick={() => setMenuOpen(false)}
                        >
                          <PlayIcon />
                          <span className="pack-menu-copy">
                            <span className="pack-menu-label">继续答题</span>
                            <span className="pack-menu-note">回到第 {focusN} 题</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="pack-menu-row"
                          onClick={() => {
                            setMenuOpen(false)
                            openVocab()
                          }}
                        >
                          <BookIcon />
                          <span className="pack-menu-copy">
                            <span className="pack-menu-label">生词本</span>
                            <span className="pack-menu-note">
                              {vocab.length > 0 ? `共 ${vocab.length} 个词` : '还没有生词'}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="pack-menu-row"
                          disabled={answeredCount === 0 && !score}
                          onClick={() => {
                            setMenuOpen(false)
                            if (
                              !window.confirm(
                                '从第一题重新开始？已答的题目、分数和作文都会清除。'
                              )
                            ) {
                              return
                            }
                            resetProgress(id)
                            setAnswers({})
                            setEssays({})
                            setScore(null)
                            setScoreOpen(false)
                            setFocusN(1)
                            savedN.current = 1
                            audioRef.current?.pause()
                            seek(0)
                          }}
                        >
                          <ResetIcon />
                          <span className="pack-menu-copy">
                            <span className="pack-menu-label">重新开始</span>
                            <span className="pack-menu-note">清除作答，从第 1 题开始</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="pack-menu-row"
                          disabled={answeredCount === 0}
                          onClick={() => {
                            setMenuOpen(false)
                            submit()
                          }}
                        >
                          <CheckIcon />
                          <span className="pack-menu-copy">
                            <span className="pack-menu-label">交卷看成绩</span>
                            <span className="pack-menu-note">
                              {answeredCount === 0
                                ? '还没有作答'
                                : `已答 ${answeredCount} / ${total}`}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="pack-menu-row"
                          onClick={() => navigate('/')}
                        >
                          <ExitIcon />
                          <span className="pack-menu-copy">
                            <span className="pack-menu-label">退出练习</span>
                            <span className="pack-menu-note">进度已保存，随时可以回来</span>
                          </span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  className="np vocab-jump"
                  onClick={openVocab}
                  aria-label={
                    vocab.length ? `打开生词本，共 ${vocab.length} 个词` : '打开生词本'
                  }
                >
                  <BookIcon size={15} />
                  {vocab.length > 0 && (
                    <span className="vocab-jump-count">{vocab.length}</span>
                  )}
                </button>
              </div>

          {focusSection && (
            <header className="article-head">
              <h2 className="article-title">
                <span className="article-kicker">{kicker}</span>
                <span className="article-sep" aria-hidden="true">
                  ·
                </span>
                {headline}
              </h2>
              {focusSection.instruction && (
                <p className="article-lede">{focusSection.instruction}</p>
              )}
            </header>
          )}
          <QuestionCard
            key={focusQ.n}
            question={focusQ}
            base={base}
            source={`${pack.title} · 第 ${focusQ.n} 题`}
            selected={answers[focusQ.n]}
            onSelect={(key) => selectAnswer(focusQ.n, key)}
            onPlayAudio={playQuestion}
            essayValue={essays[focusQ.n] || ''}
            onEssayChange={(text) => changeEssay(focusQ.n, text)}
          />
        </div>

        <ControlBar
          focusN={focusN}
          total={total}
          hasAudio={focusQ.audioStart != null}
          currentTime={currentTime}
          duration={duration}
          playing={playing}
          buffering={buffering}
          audioError={audioError}
          rate={rate}
          onToggle={togglePlay}
          onRetry={retryAudio}
          onPrev={() => goTo(focusN - 1)}
          onNext={() => goTo(focusN + 1)}
          onSeek={seek}
          onRate={changeRate}
          onGrid={() => setGridOpen(true)}
          onSubmit={submit}
          onSettings={() => setSettingsOpen(true)}
        />
      </div>

      {gridOpen && (
        <div
          className="sheet-overlay"
          role="dialog"
          aria-label="题目导航"
          onClick={() => setGridOpen(false)}
        >
          <div className="score-sheet grid-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" aria-hidden="true" />
            <h2 className="score-title">题目导航</h2>
            <div className="grid-progress">
              <div className="grid-progress-head">
                <span className="grid-progress-pack">{pack.title}</span>
                <span>
                  已答 {answeredCount} / {total}
                </span>
              </div>
              <div className="grid-progress-track">
                <i style={{ width: `${(answeredCount / total) * 100}%` }} />
              </div>
            </div>

            {pack.sections.map((sec) => {
              const secQs = pack.questions.filter((q) => q.section === sec.id)
              if (!secQs.length) return null
              return (
                <section className="grid-section" key={sec.id}>
                  <h3 className="grid-section-title">
                    {sec.part} · {sec.title}
                  </h3>
                  <div className="grid-chips">
                    {secQs.map((q) => (
                      <button
                        key={q.n}
                        className={`grid-chip ${isDone(q) ? 'grid-answered' : ''} ${
                          q.n === focusN ? 'grid-focus' : ''
                        }`}
                        onClick={() => {
                          setGridOpen(false)
                          goTo(q.n)
                        }}
                        aria-current={q.n === focusN ? 'true' : undefined}
                        aria-label={`第 ${q.n} 题${isDone(q) ? '，已答' : ''}`}
                      >
                        {q.n}
                      </button>
                    ))}
                  </div>
                </section>
              )
            })}

            <button
              className="btn-primary grid-submit"
              onClick={() => {
                setGridOpen(false)
                submit()
              }}
            >
              交卷
            </button>
          </div>
        </div>
      )}

      {scoreOpen && (
        <ScoreSummary
          pack={pack}
          answers={answers}
          score={score}
          onClose={() => setScoreOpen(false)}
          onJump={(n) => {
            setScoreOpen(false)
            goTo(n)
          }}
        />
      )}

      {/* single shared audio element */}
      <audio
        ref={audioRef}
        src={base + pack.audio}
        preload="auto"
        onPlay={() => {
          setPlaying(true)
          setBuffering(false)
          pendingPlay.current = false
        }}
        onPlaying={() => {
          setPlaying(true)
          setBuffering(false)
          pendingPlay.current = false
        }}
        onPause={() => {
          setPlaying(false)
          if (!audioRef.current?.seeking) setBuffering(false)
        }}
        onEnded={() => {
          setPlaying(false)
          pendingPlay.current = false
          setBuffering(false)
        }}
        onWaiting={() => {
          const a = audioRef.current
          // preload can emit waiting while paused; that is not an active buffer
          if (a && (!a.paused || a.seeking)) setBuffering(true)
        }}
        onStalled={() => {
          const a = audioRef.current
          if (a && !a.paused) setBuffering(true)
        }}
        onCanPlay={() => setBuffering(false)}
        onCanPlayThrough={() => setBuffering(false)}
        onLoadedMetadata={(e) => {
          const a = e.currentTarget
          setDuration(a.duration || 0)
          // the file finally has a timeline: land the position that was asked
          // for while it was still loading (initial tap, retry, new format)
          const t = wantPos.current
          if (t != null && Math.abs(a.currentTime - t) > 0.5) {
            setBuffering(true)
            try {
              a.currentTime = Math.min(t, a.duration || t)
            } catch {
              /* the element will report an error if it cannot seek */
            }
          } else {
            setBuffering(false)
          }
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget
          setCurrentTime(a.currentTime)
          // playback has moved past the parked spot, so it is no longer a
          // request to be re-applied
          if (wantPos.current != null && a.currentTime > wantPos.current + 1.5) {
            wantPos.current = null
          }
        }}
        onSeeked={() => {
          const a = audioRef.current
          const t = wantPos.current
          // iOS can drop a seek to a part that has not been fetched and report
          // zero instead; ask once more rather than play the wrong minute
          if (a && t != null && Math.abs(a.currentTime - t) > 1 && seekTries.current < 2) {
            seekTries.current += 1
            a.currentTime = Math.min(t, a.duration || t)
            return
          }
          // the new position is buffered: start playback if one was requested
          setBuffering(false)
          if (pendingPlay.current) {
            pendingPlay.current = false
            attemptPlay()
          }
        }}
        onError={() => {
          const a = audioRef.current
          if (!a) return
          // only a format the browser cannot decode justifies switching files.
          // a dropped connection used to fall through to the heavier fallback,
          // which then buffered even more slowly on the same bad link
          const unsupported = a.error?.code === 4
          if (unsupported && pack.audioFallback && !fallbackTried.current) {
            fallbackTried.current = true
            wantPos.current = wantPos.current != null ? wantPos.current : a.currentTime || currentTime
            pendingPlay.current = pendingPlay.current || !a.paused
            a.src = base + pack.audioFallback
            a.load()
            return
          }
          setBuffering(false)
          setAudioError('音频加载失败')
        }}
      >
        <track kind="captions" />
      </audio>

      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} />}
    </div>
  )
}
