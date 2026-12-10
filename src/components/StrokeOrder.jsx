import { useEffect, useId, useState } from 'react'
import {
  STROKE_DRAW,
  STROKE_STEP,
  getChar,
  loadChar,
  medianLength,
  medianPath,
} from '../lib/hanzi.js'

// A stroke is revealed by growing a dash along its median, from nothing to the
// whole path. The dash has to stay strictly shorter than the gap, and the
// resting offset has to sit inside the gap: with dash == gap and offset ==
// length the dash boundary lands exactly on the path start, and the renderer
// paints a round cap there even though the dash has zero length. That zero
// length cap is the loose dot that used to sit in every box before the first
// stroke ran. A gap of two path lengths keeps the next dash in the pattern
// past the end of the path, so the resting frame is genuinely empty.
const GAP = 12

export default function StrokeOrder({ char, size = 56, replay = 0, bare = false }) {
  const [data, setData] = useState(() => getChar(char))
  const rawId = useId()
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '')

  useEffect(() => {
    const hit = getChar(char)
    setData(hit)
    if (hit) return undefined
    let alive = true
    loadChar(char).then((d) => {
      if (alive && d) setData(d)
    })
    return () => {
      alive = false
    }
  }, [char])

  const boxClass = bare ? 'stroke-box is-bare' : 'stroke-box'
  const boxStyle = bare ? undefined : { width: size, height: size }

  if (!data) {
    return (
      <span className={boxClass} style={boxStyle}>
        <span className="stroke-fallback">{char}</span>
      </span>
    )
  }

  return (
    <span className={boxClass} style={boxStyle} key={replay}>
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
                      animationDelay: `${i * STROKE_STEP}ms`,
                      animationDuration: `${STROKE_DRAW}ms`,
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
