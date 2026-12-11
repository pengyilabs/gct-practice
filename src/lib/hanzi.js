// Per-character stroke data from hanzi-writer-data: the filled outline of every
// stroke plus its median, the skeleton a hand follows when writing it. One
// small JSON per character, fetched on demand and cached for the session, so
// the word sheet animation and the practice pad share the same copy.
const CDN = 'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/'
const cache = new Map()

// one stroke roughly every third of a second: fast enough to read the order,
// slow enough to actually watch the hand move
export const STROKE_STEP = 320
export const STROKE_DRAW = 300

export function medianPath(points) {
  const [x0, y0] = points[0]
  let d = `M ${x0} ${y0}`
  for (let i = 1; i < points.length; i += 1) {
    d += ` L ${points[i][0]} ${points[i][1]}`
  }
  return d
}

export function medianLength(points) {
  let len = 0
  for (let i = 1; i < points.length; i += 1) {
    len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  }
  return Math.max(len, 1)
}

// The stroke outline is drawn by sweeping a thick line along its median, so
// that line has to be at least as wide as the stroke itself. A flat 124 was
// not: measured over every character in the papers, 8.5% of strokes flare
// wider than 62 units from their median — a 捺 tail, the tip of a 锋 — and
// those corners sit outside the sweep, popping in as detached specks. So the
// width is measured per stroke instead of guessed once.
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

export function getChar(char) {
  return cache.get(char) || null
}

export async function loadChar(char) {
  const hit = cache.get(char)
  if (hit) return hit
  try {
    const res = await fetch(CDN + encodeURIComponent(char) + '.json')
    if (!res.ok) return null
    const raw = await res.json()
    if (!raw || !raw.strokes || !raw.medians) return null
    if (raw.strokes.length !== raw.medians.length) return null
    const ready = prepare(raw)
    cache.set(char, ready)
    return ready
  } catch {
    return null
  }
}

// What is wrong with the line the finger drew, if anything? Null means the
// stroke is right. Three things have to line up: both ends land near the ends
// of the real stroke, the line follows the median instead of cutting a corner,
// and the hand travels the right way round. The returned word is what the pad
// tells the writer, because "wrong" on its own teaches nothing. All distances
// are in the 1024-unit glyph box, where a finger's wobble is large enough that
// the tolerances have to be generous.
export function strokeProblem(drawn, median) {
  if (!drawn || !drawn.length) return 'short'
  if (!median || median.length < 2) return null

  const [sx, sy] = drawn[0]
  const [ex, ey] = drawn[drawn.length - 1]
  const start = median[0]
  const end = median[median.length - 1]
  const startDist = Math.hypot(sx - start[0], sy - start[1])
  const endDist = Math.hypot(ex - end[0], ey - end[1])
  const target = medianLength(median)

  // a single point can only be judged by where it landed: a tap is how short
  // strokes like 丶 get written, and how a mis-touch gets caught
  if (drawn.length < 2) {
    if (target >= 320) return 'short'
    return Math.min(startDist, endDist) < 240 ? null : 'start'
  }

  let drawnLen = 0
  let worst = 0
  let sum = 0
  for (let i = 0; i < drawn.length; i += 1) {
    const p = drawn[i]
    if (i) {
      drawnLen += Math.hypot(p[0] - drawn[i - 1][0], p[1] - drawn[i - 1][1])
    }
    const d = distanceToLine(p, median)
    sum += d
    worst = Math.max(worst, d)
  }
  const mean = sum / drawn.length

  const mx = end[0] - start[0]
  const my = end[1] - start[1]
  const cos =
    ((ex - sx) * mx + (ey - sy) * my) /
    (Math.hypot(ex - sx, ey - sy) * Math.hypot(mx, my) || 1)

  // direction first: a 一 written right to left is a different stroke, and its
  // start and end are swapped rather than merely misplaced
  // (below ~80 units the stroke is shorter than a fingertip, so it is noise)
  if (target >= 80 && cos <= 0.1) return 'direction'
  if (startDist >= 240) return 'start'
  if (endDist >= 280) return 'end'
  if (mean >= 125 || worst >= 340) return 'shape'
  if (Math.abs(drawnLen - target) >= Math.max(200, target * 0.95)) return 'short'
  return null
}
