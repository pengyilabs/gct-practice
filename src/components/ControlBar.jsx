import { useCallback, useEffect, useRef, useState } from 'react'
import { fmtTime } from '../lib/storage.js'
import { GearIcon, GridIcon } from './Icons.jsx'

const RATES = [0.75, 1, 1.25, 1.5]

function TrackScrub({ currentTime, duration, onSeek }) {
  const trackRef = useRef(null)
  const dragging = useRef(false)
  const previewRef = useRef(null)
  const [preview, setPreview] = useState(null)
  const len = Math.max(0, duration)
  const shown = preview != null ? preview : currentTime
  const cur = Math.min(Math.max(shown, 0), len)
  const pct = len > 0 ? (cur / len) * 100 : 0

  const timeFromEvent = useCallback(
    (e) => {
      const el = trackRef.current
      if (!el || len <= 0) return null
      const rect = el.getBoundingClientRect()
      const clientX = e.touches?.[0]?.clientX ?? e.clientX
      const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
      return frac * len
    },
    [len]
  )

  const start = (e) => {
    const t = timeFromEvent(e)
    if (t == null) return
    dragging.current = true
    previewRef.current = t
    setPreview(t)
  }

  const move = (e) => {
    if (!dragging.current) return
    const t = timeFromEvent(e)
    if (t == null) return
    previewRef.current = t
    setPreview(t)
  }

  // only commit the seek on release: dragging used to fire dozens of seeks,
  // which left iPad Safari stuck waiting on a cancelled range request
  const finish = () => {
    if (!dragging.current) return
    dragging.current = false
    const t = previewRef.current
    previewRef.current = null
    setPreview(null)
    if (t != null) onSeek(t)
  }

  const onMouseDown = (e) => {
    e.preventDefault()
    start(e)
    const onMove = (ev) => move(ev)
    const onUp = () => {
      finish()
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <div
      ref={trackRef}
      className="scrub"
      role="slider"
      aria-label="全片音频进度"
      aria-valuemin={0}
      aria-valuemax={Math.round(len)}
      aria-valuenow={Math.round(cur)}
      aria-disabled={len <= 0}
      tabIndex={0}
      onMouseDown={onMouseDown}
      onTouchStart={start}
      onTouchMove={move}
      onTouchEnd={finish}
      onTouchCancel={finish}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onSeek(Math.max(0, cur - 5))
        if (e.key === 'ArrowRight') onSeek(Math.min(len, cur + 5))
      }}
    >
      <div className="scrub-track">
        <div className="scrub-fill" style={{ width: `${pct}%` }} />
        <div className="scrub-thumb" style={{ left: `${pct}%` }} />
      </div>
    </div>
  )
}

export default function ControlBar({
  focusN,
  total,
  hasAudio,
  currentTime,
  duration,
  playing,
  buffering,
  audioError,
  rate,
  onToggle,
  onRetry,
  onPrev,
  onNext,
  onSeek,
  onRate,
  onGrid,
  onSubmit,
  onSettings,
}) {
  const cycleRate = () => onRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])
  const [slow, setSlow] = useState(false)

  // if a seek sits on "buffering" for too long, give the user a way out
  useEffect(() => {
    if (!buffering) {
      setSlow(false)
      return
    }
    const t = setTimeout(() => setSlow(true), 8000)
    return () => clearTimeout(t)
  }, [buffering])

  return (
    <div className={`ctrl-bar ${hasAudio ? '' : 'ctrl-bar-quiet'}`}>
      {hasAudio && (
        <div className="ctrl-scrub-row">
          <span className="ctrl-time">{fmtTime(currentTime)}</span>
          <TrackScrub currentTime={currentTime} duration={duration} onSeek={onSeek} />
          <span className="ctrl-time">{fmtTime(duration)}</span>
        </div>
      )}

      {hasAudio && (buffering || audioError) && (
        <div
          className={`ctrl-status ${audioError ? 'is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {audioError ? (
            <>
              音频加载失败
              <button className="ctrl-retry" onClick={onRetry}>
                重试
              </button>
            </>
          ) : (
            <>
              缓冲中…
              {slow && (
                <button className="ctrl-retry" onClick={onRetry}>
                  加载较慢，重试
                </button>
              )}
            </>
          )}
        </div>
      )}

      <div className="ctrl-row">
        {hasAudio ? (
          <button
            className="ctrl-chip ctrl-rate"
            onClick={cycleRate}
            aria-label={`播放速度 ${rate} 倍，点击切换`}
          >
            {rate}×
          </button>
        ) : (
          // reading questions have no recording, so the transport collapses to
          // plain navigation instead of offering controls that do nothing
          <span className="ctrl-quiet-note">本题无音频</span>
        )}

        <div className="ctrl-center">
          <button
            className="ctrl-arrow"
            onClick={onPrev}
            disabled={focusN <= 1}
            aria-label="上一题"
          >
            ‹
          </button>
          {hasAudio && (
            <button
              className="ctrl-play"
              onClick={audioError ? onRetry : onToggle}
              disabled={duration <= 0 && !audioError}
              aria-label={
                audioError ? '重试加载音频' : playing ? '暂停' : '播放'
              }
              aria-busy={buffering}
            >
              {audioError ? '↻' : playing ? '❚❚' : '▶'}
            </button>
          )}
          {focusN >= total ? (
            <button className="ctrl-submit" onClick={onSubmit} aria-label="交卷查看成绩">
              交卷
            </button>
          ) : (
            <button className="ctrl-arrow" onClick={onNext} aria-label="下一题">
              ›
            </button>
          )}
        </div>

        <div className="ctrl-right">
          <button
            className="ctrl-chip"
            onClick={onSettings}
            aria-label="打开设置"
          >
            <GearIcon size={15} />
          </button>
          <button
            className="ctrl-chip ctrl-grid"
            onClick={onGrid}
            aria-label={`题目导航，第 ${focusN} / ${total} 题`}
          >
            <GridIcon size={15} />
            <span>
              {focusN}/{total}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
