import { useState, useEffect, useRef } from 'react'
import useNasaImages from './useNasaImages.js'

const SECONDS_PER_IMAGE = 8

const pad = (n) => String(n).padStart(2, '0')
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

export default function App() {
  const [mm, setMm] = useState('25')
  const [ss, setSs] = useState('00')
  const [remaining, setRemaining] = useState(25 * 60)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const [started, setStarted] = useState(false)
  const [offset, setOffset] = useState(0)

  const endRef = useRef(0)
  const { images, error } = useNasaImages()

  const duration = clamp(Number(mm) || 0, 0, 599) * 60 + clamp(Number(ss) || 0, 0, 59)
  const idle = !running && !started

  // Countdown driven by a wall-clock deadline so it stays accurate even if
  // the tab is throttled in the background.
  useEffect(() => {
    if (!running) return
    endRef.current = Date.now() + remaining * 1000
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        setRunning(false)
        setDone(true)
        chime()
      }
    }, 200)
    return () => clearInterval(id)
  }, [running]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    // Only fall back to `remaining` when genuinely resuming a paused run —
    // after finishing, `remaining` is 0 and we need the full duration again.
    const resuming = started && !done && remaining > 0
    const total = resuming ? remaining : duration
    if (total <= 0) return
    if (done) setOffset((o) => o + 1) // fresh photos on the next run
    setRemaining(total)
    setStarted(true)
    setDone(false)
    setRunning(true)
  }

  const reset = () => {
    setRunning(false)
    setDone(false)
    setStarted(false)
    setRemaining(duration)
    setOffset((o) => o + 1)
  }

  // Advance through the photo set as time elapses.
  const elapsed = (started ? duration : 0) - remaining
  const index = images.length
    ? (offset + Math.floor(Math.max(0, elapsed) / SECONDS_PER_IMAGE)) % images.length
    : 0
  const current = images[index]

  const display = idle ? null : `${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`

  return (
    <div className={`app ${done ? 'done' : ''}`}>
      <div className="stars" aria-hidden="true" />

      <div className="gallery" aria-hidden="true">
        {images.map((img, i) => (
          <div
            key={img.src}
            className={`frame ${i === index ? 'on' : ''}`}
            style={{ backgroundImage: `url(${img.src})` }}
          />
        ))}
      </div>
      <div className="scrim" aria-hidden="true" />

      <main className="center">
        {idle ? (
          <div className="editor">
            <input
              value={mm}
              onChange={(e) => setMm(e.target.value.replace(/\D/g, '').slice(0, 3))}
              onBlur={() => setMm(pad(clamp(Number(mm) || 0, 0, 599)))}
              aria-label="minutes"
            />
            <span className="colon">:</span>
            <input
              value={ss}
              onChange={(e) => setSs(e.target.value.replace(/\D/g, '').slice(0, 2))}
              onBlur={() => setSs(pad(clamp(Number(ss) || 0, 0, 59)))}
              aria-label="seconds"
            />
          </div>
        ) : (
          <div className="clock">{display}</div>
        )}

        <p className="status">
          {done
            ? 'mission complete'
            : running
              ? current?.title || 'transmitting…'
              : idle
                ? 'set your countdown'
                : 'paused'}
        </p>

        <div className="actions">
          {!running ? (
            <button className="go" onClick={start} disabled={duration <= 0 && idle}>
              {done ? 'Again' : started ? 'Resume' : 'Begin'}
            </button>
          ) : (
            <button className="go" onClick={() => setRunning(false)}>
              Pause
            </button>
          )}
          {started && (
            <button className="link" onClick={reset}>
              Reset
            </button>
          )}
        </div>
      </main>

      {current && !idle && (
        <footer className="caption">
          <span className="t">{current.title}</span>
          <span className="d">
            {current.date}
            {current.copyright ? ` · ${current.copyright}` : ' · NASA APOD'}
          </span>
        </footer>
      )}

      {error && <footer className="caption err">offline — {error}</footer>}
    </div>
  )
}

// Two soft sine tones, no audio files needed.
function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[659.25, 987.77].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const t = ctx.currentTime + i * 0.18
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.2, t + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
      o.connect(g).connect(ctx.destination)
      o.start(t)
      o.stop(t + 1.7)
    })
  } catch {
    /* no audio available */
  }
}
