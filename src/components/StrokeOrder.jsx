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

// one stroke roughly every third of a second: fast enough to read the order,
// slow enough to actually watch the hand move
const STEP = 320
const DRAW = 300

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
        cache.set(char, d)
        setData(d)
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
                    strokeWidth="124"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={len}
                    strokeDashoffset={len}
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
