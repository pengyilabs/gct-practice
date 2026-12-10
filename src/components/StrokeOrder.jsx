import { useEffect, useId, useState } from 'react'

// Stroke outlines come from hanzi-writer-data, one small JSON per character.
// Fetched on demand and kept in memory: no bundled multi-megabyte font file.
const CDN = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/'
const cache = new Map()

function medianPath(points) {
  const [x0, y0] = points[0]
  let d = `M ${x0} ${y0}`
  for (let i = 1; i < points.length; i += 1) {
    d += ` L ${points[i][0]} ${points[i][1]}`
  }
  return d
}

function medianLength(points) {
  let len = 0
  for (let i = 1; i < points.length; i += 1) {
    len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  }
  return Math.max(len, 1)
}

// The stroke is revealed by sweeping a thick line along its median, so that
// line has to be at least as wide as the stroke itself. A flat 124 was not:
// measured over every character in the papers, 8.5% of strokes flare wider
// than 62 units from their median — a 捺 tail, the tip of a 锋 — and those
// corners sit outside the sweep, popping in as detached specks. So the width
// is measured per stroke instead of guessed once.
function samplesOf(d, per = 10) {
  const t = d.match(/[MLQCZ]|-?\d*\.?\d+/g) || []
  const pts = []
  let i = 0
  let cmd = null
  let cur = [0, 0]
  const num = () => Number(t[i++])
  while (i < t.length) {
    if (/[MLQCZ]/.test(t[i])) cmd = t[i++]
    if (cmd === 'M' || cmd === 'L') {
      cur = [num(), num()]
      pts.push(cur)
      if (cmd === 'M') cmd = 'L'
    } else if (cmd === 'Q' || cmd === 'C') {
      const a = [num(), num()]
      const b = cmd === 'C' ? [num(), num()] : null
      const p = [num(), num()]
      for (let s = 1; s <= per; s += 1) {
        const u = s / per
        const v = 1 - u
        if (b) {
          pts.push([
            v ** 3 * cur[0] + 3 * v ** 2 * u * a[0] + 3 * v * u ** 2 * b[0] + u ** 3 * p[0],
            v ** 3 * cur[1] + 3 * v ** 2 * u * a[1] + 3 * v * u ** 2 * b[1] + u ** 3 * p[1],
          ])
        } else {
          pts.push([
            v ** 2 * cur[0] + 2 * v * u * a[0] + u ** 2 * p[0],
            v ** 2 * cur[1] + 2 * v * u * a[1] + u ** 2 * p[1],
          ])
        }
      }
      cur = p
    } else if (cmd === 'Z') {
      cmd = null
    }
  }
  return pts
}

function distanceToLine(p, line) {
  let best = Infinity
  for (let i = 1; i < line.length; i += 1) {
    const a = line[i - 1]
    const b = line[i]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l2 = dx * dx + dy * dy
    let u = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0
    u = Math.max(0, Math.min(1, u))
    best = Math.min(best, Math.hypot(p[0] - (a[0] + u * dx), p[1] - (a[1] + u * dy)))
  }
  return best
}

// the widest the stroke ever gets from its own median, plus a little slack so
// sampling never clips a corner
function sweepWidth(stroke, median) {
  let reach = 0
  for (const p of samplesOf(stroke)) {
    reach = Math.max(reach, distanceToLine(p, median))
  }
  return Math.min(320, Math.max(110, 2 * (reach + 8)))
}

function prepare(raw) {
  const widths = raw.strokes.map((s, i) => {
    const median = raw.medians[i]
    return median && median.length > 1 ? sweepWidth(s, median) : 0
  })
  return { ...raw, widths }
}

// one stroke roughly every third of a second: fast enough to read the order,
// slow enough to actually watch the hand move
const STEP = 320
const DRAW = 300

// A stroke is revealed by growing a dash along its median, from nothing to the
// whole path. The dash has to stay strictly shorter than the gap, and the
// resting offset has to sit inside the gap: with dash == gap and offset ==
// length the dash boundary lands exactly on the path start, and the renderer
// paints a round cap there even though the dash has zero length. That zero
// length cap is the loose dot that used to sit in every box before the first
// stroke ran. A gap of two path lengths keeps the next dash in the pattern
// past the end of the path, so the resting frame is genuinely empty.
const GAP = 12

export default function StrokeOrder({ char, size = 56, replay = 0 }) {
  const [data, setData] = useState(() => cache.get(char) || null)
  const rawId = useId()
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '')

  useEffect(() => {
    if (cache.has(char)) {
      setData(cache.get(char))
      return undefined
    }
    let alive = true
    fetch(CDN + encodeURIComponent(char) + '.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d || !d.strokes) return
        const ready = prepare(d)
        cache.set(char, ready)
        setData(ready)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [char])

  if (!data) {
    return (
      <span className="stroke-box" style={{ width: size, height: size }}>
        <span className="stroke-fallback">{char}</span>
      </span>
    )
  }

  return (
    <span className="stroke-box" style={{ width: size, height: size }} key={replay}>
      <svg viewBox="0 0 1024 1024" width="100%" height="100%" aria-hidden="true">
        {/* the dataset is drawn with the origin at the bottom left */}
        <g transform="scale(1, -1) translate(0, -900)">
          {data.strokes.map((d, i) => {
            const maskId = `sk-${uid}-${i}`
            const points = data.medians[i]
            const width = data.widths[i]

            // no usable median: nothing to sweep, so show the stroke whole
            if (!width || !points || points.length < 2) {
              return <path key={i} d={d} fill="currentColor" />
            }

            const len = medianLength(points)
            return (
              <g key={i}>
                <mask
                  id={maskId}
                  maskUnits="userSpaceOnUse"
                  x="0"
                  y="0"
                  width="1024"
                  height="1024"
                >
                  <path
                    d={medianPath(points)}
                    fill="none"
                    stroke="#fff"
                    strokeWidth={width}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={`${len} ${len * 2 + GAP}`}
                    strokeDashoffset={len + GAP}
                    className="stroke-trace"
                    style={{
                      animationDelay: `${i * STEP}ms`,
                      animationDuration: `${DRAW}ms`,
                    }}
                  />
                </mask>
                <path d={d} fill="currentColor" mask={`url(#${maskId})`} />
              </g>
            )
          })}
        </g>
      </svg>
    </span>
  )
}
