import { useEffect, useMemo, useRef, useState } from 'react'
import StrokeOrder from './StrokeOrder.jsx'
import { loadChar, medianPath, strokeProblem, STROKE_DRAW, STROKE_STEP } from '../lib/hanzi.js'

// the steps from the glyph box (1024 units) to the box on screen
const BOX = 1024
const BASELINE = 900 // the dataset puts y=900 at the bottom of the box

// what the pad says after a miss: naming the mistake is the teaching
const PROBLEM = {
  start: '起笔的位置不对',
  end: '收笔的位置不对',
  shape: '离笔画太远',
  direction: '方向反了，要从起笔处开始',
  short: '这一笔的长短不对',
}

// a resting hand is not a finger: while the pencil is in use, touches are
// ignored, and they come back a moment after the pencil leaves the glass
const PALM_GRACE = 2500

// the cards either side of the one you are writing look like empty pads: same
// grid, same faint glyph, so swiping shows the next character rather than a
// blank box that only fills in once it becomes current
function GhostChar({ char }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    let alive = true
    loadChar(char).then((d) => {
      if (alive) setData(d)
    })
    return () => {
      alive = false
    }
  }, [char])

  return (
    <span className="practice-stage is-idle" aria-hidden="true">
      <svg className="practice-canvas" viewBox={`0 0 ${BOX} ${BOX}`}>
        <g className="practice-grid">
          <line x1={BOX / 2} y1="0" x2={BOX / 2} y2={BOX} />
          <line x1="0" y1={BOX / 2} x2={BOX} y2={BOX / 2} />
        </g>
        {data && (
          <g transform="scale(1, -1) translate(0, -900)" className="practice-ghost">
            {data.strokes.map((d, i) => (
              <path key={i} d={d} fill="currentColor" />
            ))}
          </g>
        )}
      </svg>
    </span>
  )
}

export default function StrokePractice({
  chars,
  word,
  pinyin,
  gloss = '',
  onClose,
  embedded = false,
}) {
  const [index, setIndex] = useState(0)
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  // what is written is kept per character, so leaving one card and coming back
  // finds it as you left it rather than blank
  const [steps, setSteps] = useState({})
  const [tries, setTries] = useState({})
  const [complete, setComplete] = useState({})
  // a character that has just been written gets its reading shown for a moment
  // before the square offers itself again: said, then quiet, then writable
  const [said, setSaid] = useState(0)
  const [settled, setSettled] = useState(true)
  const [live, setLive] = useState(null)
  const [flash, setFlash] = useState(0)
  const [miss, setMiss] = useState(0)
  const [hint, setHint] = useState('')
  const [run, setRun] = useState(0)
  const [hintOn, setHintOn] = useState(true)
  const svgRef = useRef(null)
  const stageRef = useRef(null)
  const strokeRef = useRef(null)
  const flashTimer = useRef(0)
  const hintTimer = useRef(0)
  const lastPen = useRef(0)
  const trackRef = useRef(null)
  const cardsRef = useRef([])
  const settleTimer = useRef(0)
  const rootRef = useRef(null)
  const wrapRef = useRef(null)

  const char = chars[index] || ''
  const total = data ? data.strokes.length : 0
  const done = steps[index] || 0
  const misses = tries[index] || 0
  const finished = total > 0 && done >= total
  const allDone = chars.length > 0 && chars.every((_, i) => complete[i])

  // the reading belongs to the word, so it is only split per character when it
  // divides evenly: 应用 → yìng / yòng, but 花儿 stays on one line
  const sylls = (() => {
    const parts = (pinyin || '').trim().split(/\s+/).filter(Boolean)
    return parts.length === chars.length ? parts : null
  })()
  const syll = sylls ? sylls[index] || '' : ''

  const go = (i) => setIndex(Math.max(0, Math.min(i, chars.length - 1)))

  // Inside a column the pad is not measured against the screen: it takes the
  // lane the layout gives it, as tall as that lane, and a little narrower than
  // the column so the next character shows at the edge — a carousel nobody can
  // see the ends of is a single character with a hidden feature. The lane is
  // known only after layout, hence the observer; the caption under each
  // character is 24px plus the track's own 6px of padding.
  // the square is as wide as the lane allows, and as tall as what is left once
  // the rows that are not the square have taken theirs — measured from the pad
  // itself, because a square capped by a guess leaves the reading and the button
  // stranded at the bottom of the column.
  useEffect(() => {
    if (!embedded) return undefined
    const root = rootRef.current
    const lane = wrapRef.current
    if (!root || !lane || typeof ResizeObserver === 'undefined') return undefined
    let last = 0
    const fit = () => {
      const width = root.clientWidth
      if (!width) return
      const cs = getComputedStyle(root)
      const gap = parseFloat(cs.rowGap) || 0
      const padTop = parseFloat(cs.paddingTop) || 0
      const padBottom = parseFloat(cs.paddingBottom) || 0
      const inner = root.clientHeight - padTop - padBottom

      const kids = Array.from(root.children)
      let fixed = 6 // the track's own padding above and below the card
      for (const el of kids) if (el !== lane) fixed += el.offsetHeight
      fixed += gap * Math.max(0, kids.length - 1)

      const room = inner - fixed
      if (room < 120) return
      const size = Math.round(Math.min(width * 0.8, room, 460))
      if (size < 140 || Math.abs(size - last) < 1) return
      last = size
      root.style.setProperty('--card', `${size}px`)
    }
    const ro = new ResizeObserver(fit)
    ro.observe(lane)
    ro.observe(root)
    fit()
    return () => ro.disconnect()
  }, [embedded])

  // the track follows the index however you moved it: swipe or the edge arrows
  useEffect(() => {
    const track = trackRef.current
    const card = cardsRef.current[index]
    if (!track || !card) return
    track.scrollTo({
      left:
        card.offsetLeft - track.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2,
      behavior: 'smooth',
    })
  }, [index])

  // a swipe can stop between two cards: settle on the nearer one
  const onTrackScroll = () => {
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => {
      const track = trackRef.current
      if (!track) return
      const mid = track.scrollLeft + track.clientWidth / 2
      let pick = index
      let best = Infinity
      cardsRef.current.forEach((c, i) => {
        if (!c) return
        const d = Math.abs(c.offsetLeft - track.offsetLeft + c.offsetWidth / 2 - mid)
        if (d < best) {
          best = d
          pick = i
        }
      })
      if (pick !== index) setIndex(pick)
    }, 110)
  }

  useEffect(() => {
    let alive = true
    setData(null)
    setFailed(false)
    loadChar(char).then((d) => {
      if (!alive) return
      if (d) setData(d)
      else setFailed(true)
    })
    return () => {
      alive = false
    }
  }, [char])

  useEffect(() => {
    setLive(null)
    setFlash(0)
    setHintOn(true)
    strokeRef.current = null
  }, [char])

  // another word means other characters, so nothing carries over
  useEffect(() => {
    setSteps({})
    setTries({})
    setComplete({})
  }, [word])

  // the order plays once when the character opens, then steps back so it can
  // be written from memory; 看笔顺 brings it back
  useEffect(() => {
    if (!data) return undefined
    setHintOn(true)
    const ms = data.strokes.length * STROKE_STEP + STROKE_DRAW + 420
    const t = setTimeout(() => setHintOn(false), ms)
    return () => clearTimeout(t)
  }, [data, run])

  // a finished character is acknowledged by its own reading, in the middle of
  // the square: the reward is the sound of the word, not a score. The button
  // that starts it over follows once the reading has been read
  useEffect(() => {
    if (!said) return undefined
    const t = setTimeout(() => setSettled(true), 1800)
    return () => clearTimeout(t)
  }, [said])

  useEffect(
    () => () => {
      clearTimeout(flashTimer.current)
      clearTimeout(hintTimer.current)
      clearTimeout(settleTimer.current)
    },
    []
  )

  useEffect(() => {
    // the drawer or the vocabulary column owns Escape: there is no overlay here
    if (embedded || !onClose) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, embedded])

  // client pixels to glyph units: the svg is square, so a straight proportion
  // is exact, and the glyph group flips y around the baseline
  const pointOf = (e) => {
    const r = svgRef.current.getBoundingClientRect()
    return [
      ((e.clientX - r.left) / r.width) * BOX,
      BASELINE - ((e.clientY - r.top) / r.height) * BOX,
    ]
  }

  const startStroke = (e) => {
    if (!data || finished || strokeRef.current) return
    if (!e.isPrimary) return
    if (e.pointerType === 'pen') {
      lastPen.current = performance.now()
    } else if (performance.now() - lastPen.current < PALM_GRACE) {
      return // a palm resting on the glass while the pencil writes
    }
    e.preventDefault()
    setHintOn(false)
    setHint('')
    clearTimeout(hintTimer.current)
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // captured pointers are a nicety, not a requirement
    }
    const p = pointOf(e)
    strokeRef.current = { id: e.pointerId, pts: [p] }
    setLive([p])
  }

  const moveStroke = (e) => {
    const cur = strokeRef.current
    if (!cur || cur.id !== e.pointerId) return
    const raw = e.nativeEvent
    const events = typeof raw.getCoalescedEvents === 'function' ? raw.getCoalescedEvents() : [raw]
    let added = false
    for (const ev of events) {
      const p = pointOf(ev)
      const last = cur.pts[cur.pts.length - 1]
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 6) continue
      cur.pts.push(p)
      added = true
    }
    if (added) setLive(cur.pts.slice())
  }

  const reject = () => {
    setFlash(done + 1)
    setMiss((m) => m + 1)
    clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(0), 900)
    const still =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (!still) {
      stageRef.current?.animate?.(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-7px)' },
          { transform: 'translateX(7px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 260, easing: 'ease-out' }
      )
    }
  }

  // one stroke accepted, whether it was drawn right or given up after three
  // misses; the last one of a character also marks that character as written
  const accept = () => {
    const next = done + 1
    setSteps((s) => ({ ...s, [index]: next }))
    setTries((t) => ({ ...t, [index]: 0 }))
    if (total > 0 && next >= total) {
      setComplete((c) => ({ ...c, [index]: true }))
      setSaid((n) => n + 1)
      setSettled(false)
    }
  }

  const endStroke = (e) => {
    const cur = strokeRef.current
    if (!cur || cur.id !== e.pointerId) return
    strokeRef.current = null
    setLive(null)
    if (!data || finished) return
    const problem = strokeProblem(cur.pts, data.medians[done])
    if (!problem) {
      accept()
      setFlash(0)
      setHint('')
      return
    }
    // say what was wrong; "wrong" alone teaches nothing
    setHint(problem)
    clearTimeout(hintTimer.current)
    hintTimer.current = setTimeout(() => setHint(''), 2400)
    // three misses in a row on the same stroke means the drawing is close
    // enough in spirit, or the checker is being unreasonable: show the stroke
    // and move on rather than trap the writer
    reject()
    if (misses >= 2) {
      accept()
      return
    }
    setTries((t) => ({ ...t, [index]: misses + 1 }))
  }

  const dropStroke = (e) => {
    if (strokeRef.current?.id !== e.pointerId) return
    strokeRef.current = null
    setLive(null)
  }

  // clear this character only: the one you have just written is the one you may
  // want to write again, and the others stay as you left them
  const reset = () => {
    setSteps((s) => ({ ...s, [index]: 0 }))
    setTries((t) => ({ ...t, [index]: 0 }))
    setComplete((c) => ({ ...c, [index]: false }))
    setSettled(true)
    setFlash(0)
    setLive(null)
    setHintOn(true)
    setRun((r) => r + 1)
  }

  const replayHint = () => {
    // over a finished character the demonstration would be drawn in the same
    // colour on top of the same lines, so it would look like nothing happened:
    // clear the square first, then play the order into it
    if (finished) {
      reset()
      return
    }
    setHintOn(true)
    setRun((r) => r + 1)
  }

  // the whole word, from its first character: only offered once every character
  // has been written, because until then the work in front of you is unfinished
  const restartWord = () => {
    setSteps({})
    setTries({})
    setComplete({})
    setIndex(0)
    setFlash(0)
    setLive(null)
    setHintOn(true)
    setRun((r) => r + 1)
  }

  const livePath = useMemo(
    () => (live && live.length > 1 ? medianPath(live) : null),
    [live]
  )

  // the one drawing surface; it lives in whichever card is current
  const stage = (
    <div
      className={`practice-stage ${finished ? 'is-done' : ''}`}
      ref={stageRef}
    >
      <svg
        ref={svgRef}
        className="practice-canvas"
        viewBox={`0 0 ${BOX} ${BOX}`}
        role="application"
        aria-label={`在方格里按笔顺写「${char}」`}
        onPointerDown={startStroke}
        onPointerMove={moveStroke}
        onPointerUp={endStroke}
        onPointerCancel={dropStroke}
        onContextMenu={(e) => e.preventDefault()}
      >
        <g className="practice-grid" aria-hidden="true">
          <line x1={BOX / 2} y1="0" x2={BOX / 2} y2={BOX} />
          <line x1="0" y1={BOX / 2} x2={BOX} y2={BOX / 2} />
        </g>

        {data && (
          <g transform="scale(1, -1) translate(0, -900)">
            <g className="practice-ghost" aria-hidden="true">
              {data.strokes.map((d, i) => (
                <path key={i} d={d} fill="currentColor" />
              ))}
            </g>
            {data.strokes.slice(0, done).map((d, i) => (
              <path
                key={i}
                d={d}
                fill="currentColor"
                className={`practice-ink ${i === done - 1 ? 'is-new' : ''}`}
              />
            ))}
            {flash > 0 && data.strokes[flash - 1] && (
              <path
                key={miss}
                d={data.strokes[flash - 1]}
                fill="currentColor"
                className="practice-flash"
                aria-hidden="true"
              />
            )}
            {livePath && <path d={livePath} className="practice-live" aria-hidden="true" />}
          </g>
        )}
      </svg>

      {data && (
        <div className={`practice-preview ${hintOn ? 'is-on' : 'is-out'}`} aria-hidden="true">
          <StrokeOrder key={`${char}-${run}`} char={char} replay={run} bare />
        </div>
      )}

      {/* the character is done, so the square has nothing left to ask of you.
          First it says what you have just written, then it offers to begin
          again; the way to the next character is the arrow at the edge, which
          is already there for that */}
      {finished && (
        <div className="practice-done">
          {!settled && syll ? (
            <p className="practice-said" key={said}>
              {syll}
            </p>
          ) : (
            <button type="button" className="practice-again" onClick={reset}>
              <span aria-hidden="true">↻</span> 再写一次
            </button>
          )}
        </div>
      )}
    </div>
  )

  const pad = (
    <div className={`practice ${embedded ? 'is-embedded' : ''}`} ref={rootRef}>
      <header className="practice-top">
        <div className="practice-heading">
          <p className="practice-word">{word}</p>
          {pinyin && <p className="practice-meta">{pinyin}</p>}
          {gloss && <p className="practice-gloss">{gloss}</p>}
        </div>
      </header>

      <div className="practice-track-wrap" ref={wrapRef}>
        {chars.length > 1 && (
          <button
            type="button"
            className="practice-nav is-prev"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label="上一个字"
          >
            ‹
          </button>
        )}
        <div
          className="practice-track"
          ref={trackRef}
          onScroll={onTrackScroll}
          role="group"
          aria-label="选择要写的字"
        >
          {chars.map((c, i) => (
            <div
              key={c + i}
              ref={(el) => {
                cardsRef.current[i] = el
              }}
              className={`practice-card ${i === index ? 'is-active' : ''}`}
            >
              {i === index ? (
                stage
              ) : (
                <button
                  type="button"
                  className="practice-card-ghost"
                  onClick={() => go(i)}
                  aria-label={`写第 ${i + 1} 个字「${c}」`}
                >
                  <GhostChar char={c} />
                </button>
              )}
            </div>
          ))}
        </div>
        {chars.length > 1 && (
          <button
            type="button"
            className={`practice-nav is-next ${finished ? 'is-call' : ''}`}
            onClick={() => go(index + 1)}
            disabled={index === chars.length - 1}
            aria-label="下一个字"
          >
            ›
          </button>
        )}
      </div>

      {/* the reading of the character being written, under the square and on its
          centre line — one caption rather than a label clipped at each edge */}
      <p className="practice-syll">{sylls ? sylls[index] : ''}</p>

      <p className={`practice-status ${hint ? 'is-hint' : ''}`} aria-live="polite">
        {failed ? '笔顺数据没能载入' : !data ? '正在载入…' : hint ? PROBLEM[hint] : ''}
      </p>

      <div className="practice-actions">
        {/* the whole point of the row: a named way to see the order again. It
            also nudges itself after a rejected stroke, which is the moment you
            most want to look again */}
        <button
          key={`replay-${miss}`}
          className={`practice-btn is-replay ${miss ? 'is-nudge' : ''}`}
          type="button"
          onClick={replayHint}
          disabled={!data}
        >
          <span aria-hidden="true">↻</span> 重看笔顺
        </button>
        {/* a finished character is the moment to move on, so the way forward
            gets its own words here: the edge arrow cannot hold a label without
            sitting on top of what you have just written */}
        {finished && index < chars.length - 1 && (
          <button
            type="button"
            className="practice-btn is-primary"
            onClick={() => go(index + 1)}
          >
            下一个字 <span aria-hidden="true">›</span>
          </button>
        )}
        {/* once every character has been written there is nothing left to ask
            for, so the word can be started again from its first character */}
        {allDone && (
          <button className="practice-btn" type="button" onClick={restartWord}>
            <span aria-hidden="true">↺</span> 从头再写
          </button>
        )}
        {!embedded && (
          <button className="practice-btn is-close" type="button" onClick={onClose}>
            关闭 <span className="practice-btn-x" aria-hidden="true">×</span>
          </button>
        )}
      </div>
    </div>
  )

  // in the vocabulary column the pad is a panel of the page, not a screen over it
  if (embedded) return pad

  return (
    <div
      className="practice-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`练习书写 ${word}`}
      onClick={(e) => e.stopPropagation()}
    >
      {pad}
    </div>
  )
}
